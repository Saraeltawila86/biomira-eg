// XPay (api.xpay.app) hosted checkout. The secret key is read by the calling
// server handler and passed in; nothing here is reachable from the browser.
// Payment state is always re-read from XPay, never taken from the browser.
import { PLAN_CONFIG, addDaysISO, isPast } from "./plans";

const API = "https://api.xpay.app";

/** Minor-unit exponent per currency (XPay reports 3 for the Gulf dinars). */
const THREE_DECIMALS = ["BHD", "JOD", "KWD", "LYD", "OMR", "TND", "IQD"];
export function toMinor(amount: number, currency: string): number {
  return Math.round(amount * (THREE_DECIMALS.includes(currency) ? 1000 : 100));
}

export type XPayKey = { key: string; live: boolean; configured: boolean };

/** XPay secret key from the project secrets (sk_live_/rk_live_ or the test equivalents). */
export function readXPayKey(env: { XPAY_SECRET_KEY?: string | undefined; STRIPE_LIVE_API_KEY?: string | undefined }): XPayKey {
  const key = (env.XPAY_SECRET_KEY || env.STRIPE_LIVE_API_KEY || "").trim();
  const ok = /^(sk|rk)_(live|test)_/.test(key);
  return { key: ok ? key : "", live: /^(sk|rk)_live_/.test(key), configured: ok };
}

async function call(k: XPayKey, method: "GET" | "POST", path: string, body?: unknown, idempotencyKey?: string) {
  if (!k.configured) throw new Error("Payments are not set up yet.");
  const sep = path.includes("?") ? "&" : "?";
  const headers: Record<string, string> = { Authorization: `Bearer ${k.key}`, Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
  const init: RequestInit = { method, headers, signal: AbortSignal.timeout(20000) };
  if (body !== undefined) init.body = JSON.stringify(body);
  const res = await fetch(`${API}${path}${sep}liveMode=${k.live}`, init);
  const json: any = await res.json().catch(() => null);
  if (!res.ok) {
    const message = json?.error?.message || json?.message || `XPay request failed (${res.status})`;
    console.error("XPay error:", method, path.split("?")[0], res.status, json?.error?.code || "", json?.error?.message || "");
    throw new Error(message);
  }
  return json;
}

export type CheckoutSession = {
  id: string;
  url?: string;
  status?: string; // open | complete | expired
  paymentStatus?: string; // paid | unpaid | no_payment_required
  currency?: string;
  amountTotal?: number;
  presentmentDetails?: { currency?: string; amountTotal?: number } | null;
  paymentIntent?: { id?: string } | string | null;
  metadata?: Record<string, string> | null;
};

export function createCheckoutSession(k: XPayKey, body: Record<string, unknown>, idempotencyKey: string) {
  return call(k, "POST", "/checkout/sessions", body, idempotencyKey) as Promise<CheckoutSession>;
}

export function getCheckoutSession(k: XPayKey, id: string) {
  return call(k, "GET", `/checkout/sessions/${encodeURIComponent(id)}`) as Promise<CheckoutSession>;
}

/** The amount the customer paid, in the currency they paid in (minor units). */
export function paidAmount(session: CheckoutSession): { minor: number; currency: string } {
  const p = session.presentmentDetails;
  if (p?.currency && typeof p.amountTotal === "number") return { minor: p.amountTotal, currency: p.currency.toUpperCase() };
  return { minor: Number(session.amountTotal ?? NaN), currency: String(session.currency || "").toUpperCase() };
}

/** True when XPay reports less money than the plan was billed at, in the same currency. */
export function paidLessThanBilled(
  sub: { billed_amount?: number | string | null; billed_currency?: string | null },
  paid: { minor: number; currency: string },
): boolean {
  const billed = Number(sub.billed_amount);
  const currency = String(sub.billed_currency || "").toUpperCase();
  if (!(billed > 0) || !Number.isFinite(paid.minor)) return false;
  if (paid.currency !== currency) return false;
  return paid.minor < toMinor(billed, currency);
}

/** Syncs one subscription row with the real XPay session state. Activation only on a confirmed paid session. */
export async function syncSubscription(admin: any, k: XPayKey, sessionId: string) {
  const { data: items } = await admin
    .from("subscriptions")
    .select("*")
    .eq("transaction_uuid", sessionId)
    .order("created_date", { ascending: false })
    .limit(1);
  const sub = items?.[0];
  if (!sub) return null;
  if (sub.status === "active" && sub.payment_status === "paid") return sub;

  const session = await getCheckoutSession(k, sessionId);
  const update = async (patch: Record<string, unknown>) => {
    const { data, error } = await admin.from("subscriptions").update(patch).eq("id", sub.id).select().single();
    if (error) throw new Error(error.message);
    return data;
  };

  if (session.status === "complete" && session.paymentStatus === "paid") {
    if (paidLessThanBilled(sub, paidAmount(session))) {
      console.error("XPay amount mismatch for session", sessionId);
      return update({ status: "canceled", payment_status: "amount_mismatch" });
    }
    const start = new Date();
    const intent = typeof session.paymentIntent === "string" ? session.paymentIntent : session.paymentIntent?.id;
    return update({
      status: "active",
      payment_status: "paid",
      started_date: addDaysISO(start, 0),
      ends_date: addDaysISO(start, PLAN_CONFIG[sub.plan]?.days ?? 7),
      transaction_id: intent || sub.transaction_id || null,
    });
  }
  if (session.status === "expired") return update({ status: "canceled", payment_status: "failed" });
  return sub.status === "pending" ? sub : update({ status: "pending", payment_status: "pending" });
}

/** Expires a lapsed active subscription, so access can be restricted. */
export async function expireIfLapsed(admin: any, sub: any) {
  if (sub?.status === "active" && isPast(sub.ends_date)) {
    const { data } = await admin.from("subscriptions").update({ status: "expired" }).eq("id", sub.id).select().single();
    return data ?? { ...sub, status: "expired" };
  }
  return sub;
}

/** Verifies an `XPay-Signature: t=…,v1=…` header (HMAC-SHA256 of "t.rawBody"), 5-minute tolerance. */
export async function verifyWebhookSignature(rawBody: string, header: string | null, secret: string): Promise<boolean> {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(",").map((kv) => kv.trim().split("=") as [string, string]));
  const t = Number(parts["t"]);
  const v1 = parts["v1"] || "";
  if (!t || Math.abs(Date.now() / 1000 - t) > 300) return false;
  const enc = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", cryptoKey, enc.encode(`${t}.${rawBody}`)));
  const expected = Array.from(sig, (b) => b.toString(16).padStart(2, "0")).join("");
  if (expected.length !== v1.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ v1.charCodeAt(i);
  return diff === 0;
}
