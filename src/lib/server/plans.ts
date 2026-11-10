// Shared plan catalogue — the single server-side source of truth for what is
// charged and how long a plan lasts. The client mirrors these numbers only for
// display; the amount actually sent to the payment gateway is decided here.

export const PLAN_CONFIG: Record<string, { label: string; usd: number; days: number }> = {
  trial: { label: "Free Trial", usd: 0, days: 7 },
  plan_2y: { label: "2-Year Plan", usd: 5, days: 730 },
  plan_5y: { label: "5-Year Plan", usd: 10, days: 1825 },
};

export const TRIAL_DAYS = 7;

// Currencies the XPay gateway can charge in. Anything else is billed in USD.
export const XPAY_CURRENCIES = ["EGP", "USD", "EUR", "SAR", "AED", "GBP"];

export function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDaysISO(from: Date, days: number): string {
  return isoDay(new Date(from.getTime() + days * 86400000));
}

export function planDays(plan: string): number {
  return PLAN_CONFIG[plan]?.days ?? TRIAL_DAYS;
}

// A date-only `ends_date` stays valid until the end of that day.
export function isPast(endsDate?: string | null, now: number = Date.now()): boolean {
  if (!endsDate) return false;
  const end = new Date(`${endsDate}T23:59:59`);
  return !Number.isNaN(end.getTime()) && end.getTime() < now;
}
