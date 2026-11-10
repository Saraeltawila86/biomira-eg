import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";


/** USD exchange rates for local-currency prices, refreshed at most once a day. */
export const getExchangeRates = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { loadUsdRates } = await import("@/lib/server/rates");
    return loadUsdRates();
  });

/** The visitor's country from the hosting edge (e.g. "EG"), used to pick their local currency. */
export const getVisitorCountry = createServerFn({ method: "GET" }).handler(async () => {
  const { getRequestHeader } = await import("@tanstack/react-start/server");
  const raw = (getRequestHeader("cf-ipcountry") || getRequestHeader("x-vercel-ip-country") || "").toUpperCase();
  return { country: /^[A-Z]{2}$/.test(raw) && raw !== "XX" && raw !== "T1" ? raw : null };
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
    const rows: any[] = items ?? [];
    let subscription: any = rows.find((s) => s.status === "active") || null;
    if (subscription) {
      subscription = await expireIfLapsed(supabaseAdmin, subscription);
    }
    if (rows.length > 0 && subscription?.status !== "active") {
      // No live plan. An unfinished or failed checkout never grants access:
      // show the last plan the member actually had, as ended.
      const past = rows.find((s) => s.status === "expired") || subscription || rows[0];
      subscription = { ...past, status: "expired" };
    } else if (rows.length === 0) {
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
      if (error?.code === "23505") {
        // Another request created the free week at the same moment; use that one.
        const { data: existing } = await supabaseAdmin
          .from("subscriptions")
          .select("*")
          .eq("user_id", context.userId)
          .eq("plan", "trial")
          .limit(1);
        subscription = existing?.[0] ?? null;
      } else if (error) {
        throw new Error(error.message);
      } else {
        subscription = data;
      }
    }
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    const hasAccess = Boolean(isAdmin) || subscription?.status === "active";
    return { subscription: subscription as Json, has_access: hasAccess };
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

    const { quotePlan } = await import("@/lib/currency");
    const { loadUsdRates } = await import("@/lib/server/rates");
    const { rates } = await loadUsdRates();
    const quote = quotePlan(config.usd, String(body.currency || "USD"), rates);
    const { amount, currency } = quote.charge;
    if (!XPAY_CURRENCIES.includes(currency) || !(amount > 0)) throw new Error("Could not price this plan. Please try again.");
    const language = body.language === "ar" ? "ar" : "en";
    const email = String((context.claims as Record<string, unknown>)["email"] || "");

    const res = await fetch(`${cfg.baseUrl}/payments/pay/variable-amount`, {
      method: "POST",
      headers: { "x-api-key": cfg.apiKey, "Content-Type": "application/json", Accept: "application/json" },
      signal: AbortSignal.timeout(20000),
      body: JSON.stringify({
        community_id: cfg.communityId,
        amount,
        original_amount: amount,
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
        billed_amount: amount,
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
      amount,
      currency,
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
