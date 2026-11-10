import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";

const RATES_URL = "https://open.er-api.com/v6/latest/USD";
const DAY_MS = 86400000;

/** USD exchange rates for local-currency price display, refreshed at most once a day. */
export const getExchangeRates = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const readCache = async () => {
      const { data } = await supabaseAdmin.from("exchange_rates").select("*").order("fetched_at", { ascending: false }).limit(1);
      return data?.[0] ?? null;
    };
    try {
      const cached = await readCache();
      if (cached?.fetched_at && Date.now() - new Date(cached.fetched_at).getTime() < DAY_MS) {
        return { base: cached.base, rates: cached.rates as Record<string, number>, fetched_at: cached.fetched_at, cached: true };
      }
      const res = await fetch(RATES_URL, { signal: AbortSignal.timeout(10000) });
      const data: any = await res.json().catch(() => null);
      if (!res.ok || !data?.rates) throw new Error("Exchange rate service unavailable");
      const payload = { base: "USD", rates: data.rates as Record<string, number>, fetched_at: new Date().toISOString() };
      if (cached?.id) await supabaseAdmin.from("exchange_rates").update(payload).eq("id", cached.id);
      else await supabaseAdmin.from("exchange_rates").insert(payload);
      return { ...payload, cached: false };
    } catch (error) {
      console.error("Exchange rate fetch failed:", error instanceof Error ? error.message : error);
      const stale = await readCache().catch(() => null);
      if (stale?.rates) return { base: stale.base, rates: stale.rates as Record<string, number>, fetched_at: stale.fetched_at, stale: true };
      return { base: "USD", rates: { USD: 1 } as Record<string, number>, fallback: true };
    }
  });

/** Returns the user's current subscription, creating the free trial on first use and expiring lapsed plans. */
export const ensureSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { expireIfLapsed } = await import("@/lib/server/xpay");
    const { TRIAL_DAYS, addDaysISO, isoDay } = await import("@/lib/server/plans");
    const { data: items } = await supabaseAdmin
      .from("subscriptions")
      .select("*")
      .eq("user_id", context.userId)
      .order("created_date", { ascending: false })
      .limit(20);
    let subscription: any = (items ?? []).find((s) => s.status === "active") || items?.[0] || null;
    if (subscription) {
      subscription = await expireIfLapsed(supabaseAdmin, subscription);
    } else {
      const start = new Date();
      const { data, error } = await supabaseAdmin
        .from("subscriptions")
        .insert({
          created_by_id: context.userId,
          user_id: context.userId,
          plan: "trial",
          status: "active",
          payment_status: "none",
          started_date: isoDay(start),
          ends_date: addDaysISO(start, TRIAL_DAYS),
        })
        .select()
        .single();
      if (error) throw new Error(error.message);
      subscription = data;
    }
    return { subscription: subscription as Json };
  });

/** Opens an XPay checkout for a paid plan. The amount comes from the server-side plan catalogue. */
export const createXPayCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { plan?: string; name?: string; phone?: string; currency?: string; language?: string }) => input ?? {})
  .handler(async ({ data: body, context }) => {
    const { PLAN_CONFIG, XPAY_CURRENCIES } = await import("@/lib/server/plans");
    const { buildXPayConfig } = await import("@/lib/server/xpay");
    const plan = String(body.plan || "");
    const config = PLAN_CONFIG[plan];
    if (!config || config.usd <= 0) throw new Error("Unknown plan");

    const name = String(body.name || "").trim().replace(/\s+/g, " ");
    const phone = String(body.phone || "").trim();
    if (name.split(" ").filter(Boolean).length < 2) throw new Error("Enter your first and last name.");
    if (!/^\+[1-9]\d{6,14}$/.test(phone)) throw new Error("Enter a phone number with country code, e.g. +201234567890.");

    const cfg = buildXPayConfig({
      apiKey: process.env["XPAY_API_KEY"],
      communityId: process.env["XPAY_COMMUNITY_ID"],
      variableAmountId: process.env["XPAY_VARIABLE_AMOUNT_ID"],
      baseUrl: process.env["XPAY_BASE_URL"],
    });
    if (!cfg.configured) throw new Error("XPay is not configured yet. Add the XPay secrets to enable payments.");

    const requested = String(body.currency || "").toUpperCase();
    const currency = XPAY_CURRENCIES.includes(requested) ? requested : "USD";
    const language = body.language === "ar" ? "ar" : "en";
    const email = String((context.claims as Record<string, unknown>)["email"] || "");

    const res = await fetch(`${cfg.baseUrl}/payments/pay/variable-amount`, {
      method: "POST",
      headers: { "x-api-key": cfg.apiKey, "Content-Type": "application/json", Accept: "application/json" },
      signal: AbortSignal.timeout(20000),
      body: JSON.stringify({
        community_id: cfg.communityId,
        amount: config.usd,
        original_amount: config.usd,
        currency,
        variable_amount_id: cfg.variableAmountId,
        pay_using: "card",
        language,
        billing_data: { name, email, phone_number: phone },
        custom_fields: [
          { field_label: "user_id", field_value: context.userId },
          { field_label: "plan", field_value: plan },
        ],
      }),
    });
    const payload: any = await res.json().catch(() => null);
    const data = payload?.data;
    if (!res.ok || !data?.iframe_url || !data?.transaction_uuid) {
      console.error("XPay pay error:", JSON.stringify(payload));
      throw new Error(payload?.status?.message || "Could not start the payment.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: subscription, error } = await supabaseAdmin
      .from("subscriptions")
      .insert({
        created_by_id: context.userId,
        user_id: context.userId,
        plan,
        status: "pending",
        payment_status: "pending",
        amount_usd: config.usd,
        billed_currency: currency,
        provider: "xpay",
        transaction_uuid: String(data.transaction_uuid),
        transaction_id: String(data.transaction_id ?? ""),
      })
      .select()
      .single();
    if (error) throw new Error(error.message);

    return {
      iframe_url: String(data.iframe_url),
      transaction_uuid: String(data.transaction_uuid),
      transaction_id: String(data.transaction_id ?? ""),
      subscription_id: subscription.id,
    };
  });

/** Confirms a transaction the browser came back from; the status is always read from XPay. */
export const syncXPayTransaction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { transaction_uuid?: string }) => input ?? {})
  .handler(async ({ data, context }) => {
    const uuid = String(data.transaction_uuid || "").trim();
    if (!uuid) throw new Error("Missing transaction_uuid");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { buildXPayConfig, syncSubscription } = await import("@/lib/server/xpay");
    const { data: items } = await supabaseAdmin
      .from("subscriptions")
      .select("id")
      .eq("transaction_uuid", uuid)
      .eq("user_id", context.userId)
      .limit(1);
    if (!items?.[0]) throw new Error("Unknown transaction");
    const cfg = buildXPayConfig({
      apiKey: process.env["XPAY_API_KEY"],
      communityId: process.env["XPAY_COMMUNITY_ID"],
      variableAmountId: process.env["XPAY_VARIABLE_AMOUNT_ID"],
      baseUrl: process.env["XPAY_BASE_URL"],
    });
    const subscription = await syncSubscription(supabaseAdmin, cfg, uuid);
    return { subscription: (subscription ?? null) as Json };
  });
