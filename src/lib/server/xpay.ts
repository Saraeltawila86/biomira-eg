// XPay helpers ported from the Base44 shared module. Configuration is read by
// the calling server handler and passed in, so nothing here touches env vars.
import { PLAN_CONFIG, addDaysISO, isPast } from "./plans";

const SUCCESS_STATES = ["SUCCESSFUL", "SUCCESS", "ACCEPTED", "PAID", "COMPLETED"];
const FAILED_STATES = ["FAILED", "FAILURE", "REJECTED", "DECLINED", "CANCELED", "CANCELLED", "EXPIRED", "VOIDED"];

export type XPayConfig = {
  apiKey: string;
  communityId: string;
  variableAmountId: number;
  baseUrl: string;
  configured: boolean;
};

export function buildXPayConfig(env: {
  apiKey?: string | undefined;
  communityId?: string | undefined;
  variableAmountId?: string | undefined;
  baseUrl?: string | undefined;
}): XPayConfig {
  const apiKey = (env.apiKey || "").trim();
  const communityId = (env.communityId || "").trim();
  const variableAmountId = Number((env.variableAmountId || "").trim());
  const baseUrl = ((env.baseUrl || "").trim() || "https://community.xpay.app/api/v1").replace(/\/+$/, "");
  return { apiKey, communityId, variableAmountId, baseUrl, configured: Boolean(apiKey && communityId && variableAmountId > 0) };
}

export function normaliseStatus(raw?: string | null): "success" | "failed" | "pending" {
  const value = (raw || "").toUpperCase();
  if (SUCCESS_STATES.includes(value)) return "success";
  if (FAILED_STATES.includes(value)) return "failed";
  return "pending";
}

// Authoritative read of a transaction straight from XPay. Never trust a status
// that arrived from the browser — the redirect URL is user-editable.
export async function fetchXPayTransaction(cfg: XPayConfig, uuid: string) {
  if (!cfg.configured) throw new Error("XPay is not configured yet");
  const res = await fetch(`${cfg.baseUrl}/communities/${cfg.communityId}/transactions/${encodeURIComponent(uuid)}/`, {
    headers: { "x-api-key": cfg.apiKey, Accept: "application/json" },
    signal: AbortSignal.timeout(15000),
  });
  const payload: any = await res.json().catch(() => null);
  if (!res.ok || !payload?.data) {
    throw new Error(payload?.status?.message || "Could not read the transaction from XPay");
  }
  return payload.data as { status: string; id: number; total_amount: string; total_amount_currency: string };
}

/** Syncs one subscription row with the real XPay transaction state. Activation only on confirmed success. */
export async function syncSubscription(admin: any, cfg: XPayConfig, uuid: string) {
  const { data: items } = await admin
    .from("subscriptions")
    .select("*")
    .eq("transaction_uuid", uuid)
    .order("created_date", { ascending: false })
    .limit(1);
  const sub = items?.[0];
  if (!sub) return null;

  const detail = await fetchXPayTransaction(cfg, uuid);
  const outcome = normaliseStatus(detail?.status);

  const update = async (patch: Record<string, unknown>) => {
    const { data, error } = await admin.from("subscriptions").update(patch).eq("id", sub.id).select().single();
    if (error) throw new Error(error.message);
    return data;
  };

  if (outcome === "success") {
    if (sub.status === "active" && sub.payment_status === "paid") return sub;
    if (paidLessThanBilled(sub, detail)) {
      console.error("XPay amount mismatch for transaction", uuid);
      return update({ status: "canceled", payment_status: "amount_mismatch" });
    }
    const start = new Date();
    return update({
      status: "active",
      payment_status: "paid",
      started_date: sub.started_date || addDaysISO(start, 0),
      ends_date: addDaysISO(start, PLAN_CONFIG[sub.plan]?.days ?? 7),
      transaction_id: String(detail?.id ?? sub.transaction_id ?? ""),
    });
  }
  if (outcome === "failed") return update({ status: "canceled", payment_status: "failed" });
  return update({ status: "pending", payment_status: "pending" });
}

/** True when XPay reports less money than the plan was billed at, in the same currency. */
export function paidLessThanBilled(
  sub: { billed_amount?: number | string | null; billed_currency?: string | null },
  detail: { total_amount?: string | number | null; total_amount_currency?: string | null },
): boolean {
  const billed = Number(sub.billed_amount);
  const paid = Number(detail.total_amount);
  if (!(billed > 0) || !Number.isFinite(paid)) return false;
  if (String(detail.total_amount_currency || "").toUpperCase() !== String(sub.billed_currency || "").toUpperCase()) return false;
  return paid + 0.01 < billed;
}

/** Expires a lapsed active subscription, so access can be restricted. */
export async function expireIfLapsed(admin: any, sub: any) {
  if (sub?.status === "active" && isPast(sub.ends_date)) {
    const { data } = await admin.from("subscriptions").update({ status: "expired" }).eq("id", sub.id).select().single();
    return data ?? { ...sub, status: "expired" };
  }
  return sub;
}
