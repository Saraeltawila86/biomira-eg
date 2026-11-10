const DAY_MS = 86400000;

/** Whole days left on a date-only `ends_date` (inclusive of the final day). */
export function daysRemaining(endsDate) {
  if (!endsDate) return 0;
  const end = new Date(`${endsDate}T23:59:59`).getTime();
  if (Number.isNaN(end)) return 0;
  return Math.max(0, Math.ceil((end - Date.now()) / DAY_MS));
}

export function isExpired(subscription) {
  return subscription?.status === "expired";
}