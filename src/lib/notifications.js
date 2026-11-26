// Browser notification helpers for reminders. The permission prompt is shown at
// a meaningful moment (the first confirmed retest package), not on app open.
export const WEEK_BEFORE_KEY = "biomira_week_before_reminders";

export function notificationPermission() {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission;
}

/** Ask once, only while the browser has not been asked yet. */
export async function askNotificationPermission() {
  if (notificationPermission() !== "default") return notificationPermission();
  try {
    return await Notification.requestPermission();
  } catch {
    return notificationPermission();
  }
}
