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

/** The visitor's country from their internet connection (e.g. "EG"), used to pick their local currency. */
export const getVisitorCountry = createServerFn({ method: "GET" }).handler(async () => {
  const { getRequestHeader } = await import("@tanstack/react-start/server");
  const { cleanCountry, firstPublicIp, countryForIp } = await import("@/lib/server/geo");
  const edge = cleanCountry(getRequestHeader("cf-ipcountry") || getRequestHeader("x-vercel-ip-country"));
  if (edge) return { country: edge };
  const ip = firstPublicIp(
    getRequestHeader("cf-connecting-ip") || getRequestHeader("x-real-ip") || getRequestHeader("x-forwarded-for"),
  );
  return { country: ip ? await countryForIp(ip) : null };
});

/** Returns the user's current subscription, creating the free trial on first use and expiring lapsed plans. */
export const ensureSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { expireIfLapsed } = await import("@/lib/server/xpay");
    const { TRIAL_DAYS, addDaysISO, isoDay } = await import("@/lib/server/plans");
    // Admins (the owner) never need a trial or plan: no record is created for them.
    const { data: isOwner } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (isOwner) return { subscription: null, has_access: true };
    const { data: items } = await supabaseAdmin
      .from("subscriptions")
      .select("*")
      .eq("user_id", context.userId)
      .order("created_date", { ascending: false })
      .limit(20);
    let rows: any[] = items ?? [];
    // Payments the member left before returning to the app: confirm them with XPay.
    const pending = rows.filter((r) => r.status === "pending" && String(r.transaction_uuid || "").startsWith("cs_")).slice(0, 3);
    if (pending.length) {
      const { readXPayKey, syncSubscription } = await import("@/lib/server/xpay");
      const key = readXPayKey(xpayKey());
      if (key.configured) {
        const synced = await Promise.all(pending.map((r) => syncSubscription(supabaseAdmin, key, r.transaction_uuid).catch(() => null)));
        rows = rows.map((r) => synced.find((x: any) => x?.id === r.id) || r);
      }
    }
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

function xpayKey() {
  return { XPAY_SECRET_KEY: process.env["XPAY_SECRET_KEY"], STRIPE_LIVE_API_KEY: process.env["STRIPE_LIVE_API_KEY"] };
}

/** Where XPay sends the member back to: this app's own https origin. */
async function returnOrigin(): Promise<string> {
  const { getRequestHeader } = await import("@tanstack/react-start/server");
  const candidates = [getRequestHeader("origin"), getRequestHeader("referer")];
  for (const c of candidates) {
    try {
      const url = new URL(String(c || ""));
      if (url.protocol === "https:") return url.origin;
    } catch {
      /* try next */
    }
  }
  return "https://base44-to-new-horizons.lovable.app";
}

/** Opens an XPay hosted checkout for a paid plan. The amount comes from the server-side plan catalogue. */
export const createXPayCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { plan?: string; currency?: string; language?: string }) => input ?? {})
  .handler(async ({ data: body, context }) => {
    const { PLAN_CONFIG } = await import("@/lib/server/plans");
    const { readXPayKey, createCheckoutSession, toMinor } = await import("@/lib/server/xpay");
    const { quotePlan, XPAY_CURRENCIES } = await import("@/lib/currency");
    const { loadUsdRates } = await import("@/lib/server/rates");
    const plan = String(body.plan || "");
    const config = PLAN_CONFIG[plan];
    if (!config || config.usd <= 0) throw new Error("Unknown plan");

    const key = readXPayKey(xpayKey());
    if (!key.configured) throw new Error("Payments are not set up yet. Please try again later.");

    const { rates } = await loadUsdRates();
    const quote = quotePlan(config.usd, String(body.currency || "USD"), rates);
    const { amount, currency } = quote.charge;
    if (!XPAY_CURRENCIES.includes(currency) || !(amount > 0)) throw new Error("Could not price this plan. Please try again.");

    const language = body.language === "ar" ? "ar" : "en";
    const claims = context.claims as Record<string, unknown>;
    const email = String(claims["email"] || "");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: profile } = await supabaseAdmin.from("profiles").select("full_name").eq("id", context.userId).maybeSingle();

    // Row first, so the session can always be matched back to this member.
    const { data: row, error: insertError } = await supabaseAdmin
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
      })
      .select()
      .single();
    if (insertError || !row) throw new Error(insertError?.message || "Could not start the payment.");

    const origin = await returnOrigin();
    const back = `${origin}/subscription-plans?session_id={CHECKOUT_SESSION_ID}`;
    const planName = plan === "plan_5y" ? "Biomira 5-Year Plan" : "Biomira 2-Year Plan";
    let session;
    try {
      session = await createCheckoutSession(
        key,
        {
          uiMode: "hosted",
          currency,
          locale: language,
          afterCompletion: { type: "redirect", redirect: { url: back } },
          cancelUrl: `${back}&canceled=1`,
          lineItems: [
            {
              priceData: { currency, unitAmount: toMinor(amount, currency), productData: { name: planName } },
              quantity: 1,
            },
          ],
          ...(email ? { customerDetails: { email, ...(profile?.full_name ? { name: profile.full_name } : {}) } } : {}),
          metadata: { user_id: context.userId, plan, subscription_id: String(row.id) },
        },
        `biomira-sub-${row.id}`,
      );
    } catch (error) {
      await supabaseAdmin.from("subscriptions").update({ status: "canceled", payment_status: "failed" }).eq("id", row.id);
      throw error;
    }
    if (!session?.id || !session.url) throw new Error("Could not start the payment.");
    await supabaseAdmin.from("subscriptions").update({ transaction_uuid: session.id }).eq("id", row.id);

    return { checkout_url: String(session.url), session_id: String(session.id), amount, currency };
  });

/** Confirms a checkout the member came back from; the status is always read from XPay. */
export const syncXPayTransaction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { session_id?: string; transaction_uuid?: string }) => input ?? {})
  .handler(async ({ data, context }) => {
    const id = String(data.session_id || data.transaction_uuid || "").trim();
    if (!id) throw new Error("Missing session_id");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { readXPayKey, syncSubscription } = await import("@/lib/server/xpay");
    const { data: items } = await supabaseAdmin
      .from("subscriptions")
      .select("id")
      .eq("transaction_uuid", id)
      .eq("user_id", context.userId)
      .limit(1);
    if (!items?.[0]) throw new Error("Unknown payment");
    const subscription = await syncSubscription(supabaseAdmin, readXPayKey(xpayKey()), id);
    return { subscription: (subscription ?? null) as Json };
  });
