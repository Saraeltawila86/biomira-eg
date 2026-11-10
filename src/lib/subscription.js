const DAY_MS = 86400000;

/** Whole days left on a date-only `ends_date` (inclusive of the final day). */
export function daysRemaining(endsDate) {
  if (!endsDate) return 0;
  const end = new Date(`${endsDate}T23:59:59`).getTime();
  if (Number.isNaN(end)) return 0;
  const left = end - Date.now();
  if (left <= 0) return 0;
  // Whole days, but never "0 days left" while the plan is still running.
  return Math.max(1, Math.floor(left / DAY_MS));
}

export function isExpired(subscription) {
  return subscription?.status === "expired";
}