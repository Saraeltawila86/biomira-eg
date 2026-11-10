// Daily-cached USD exchange rates (open.er-api.com), shared by price display
// and the XPay checkout so both convert with the same numbers.
const RATES_URL = "https://open.er-api.com/v6/latest/USD";
const DAY_MS = 86400000;

export type UsdRates = { base: string; rates: Record<string, number>; fetched_at?: string | null; stale?: boolean; fallback?: boolean; cached?: boolean };

export async function loadUsdRates(): Promise<UsdRates> {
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
    return { base: "USD", rates: { USD: 1 }, fallback: true };
  }
}
