import { useEffect, useRef } from "react";
import { api } from "@/api/client";
import { useAuth } from "@/lib/AuthContext";
import { useI18n } from "@/lib/i18n";
import { fillText } from "@/lib/i18nCatalogue";
import { useRetestFormat } from "@/lib/retestFormat";
import { todayISO } from "@/lib/retest";
import { loadResultsSince, loadRetestPackages, syncPackageStatuses } from "@/lib/retestClient";
import { WEEK_BEFORE_KEY } from "@/lib/notifications";

export default function ReminderNotifier() {
  const { t } = useI18n();
  const { shortRange } = useRetestFormat();
  const { isAuthenticated } = useAuth();
  const notifiedRef = useRef(new Set());

  // Permission is asked when the first retest package is confirmed, not here.
  // On app open, package statuses are recalculated (Tested cancels reminders).
  useEffect(() => {
    if (!isAuthenticated) return;
    loadRetestPackages()
      .then(async ({ events, items }) => {
        if (!events.length) return;
        const results = await loadResultsSince(events);
        await syncPackageStatuses(events, items, results, todayISO());
      })
      .catch(() => null);
  }, [isAuthenticated]);

  const playSound = () => {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.frequency.value = 880;
      oscillator.type = "sine";
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
      oscillator.start();
      oscillator.stop(ctx.currentTime + 0.5);
    } catch {}
  };

  useEffect(() => {
  const fireNotification = (r) => {
    // A package reminder lists the markers it was planned for.
    const packageReminder = r.kind === "RETEST_REMINDER";
    const weekBefore = packageReminder && r.status_label === "WEEK_BEFORE";
    // The 1-week text is generic: dates only, never markers or values.
    const title = weekBefore ? t("sched.weekBeforeTitle") : packageReminder ? t("calendar.retestPackage") : t("schedule.testTime");
    const body = weekBefore
      ? fillText(t("sched.weekBeforeBody"), { range: shortRange(r.start_date, r.end_date) })
      : packageReminder
      ? String(r.description || "").split("\n")[0] || r.marker_name
      : `${t("schedule.testTimeDesc")} ${r.marker_name}`;
      if ("Notification" in window && Notification.permission === "granted") {
        try {
          const n = new Notification(title, { body, tag: r.id, requireInteraction: true });
          n.onclick = () => {
            window.focus();
            if (r.parent_event_id) window.location.assign(`/calendar?event=${r.parent_event_id}`);
            n.close();
          };
        } catch {}
      }
      if ("vibrate" in navigator) {
        try { navigator.vibrate([200, 100, 200]); } catch {}
      }
      playSound();
    };

    const check = async () => {
      // Reminders belong to a signed-in account, and Settings can turn them off.
      if (!isAuthenticated) return;
      if (localStorage.getItem("instahealth_notifications") === "off") return;
      try {
        const rows = await api.entities.TestReminder.filter({ status: "UPCOMING" }, "test_date", 50);
        // The package event itself is not a reminder: its own reminder rows fire.
        const reminders = (rows || []).filter((r) => r.kind !== "RETEST_PACKAGE");
        const now = new Date();
        const weekBeforeOff = localStorage.getItem(WEEK_BEFORE_KEY) === "off";
        for (const r of reminders) {
          if (notifiedRef.current.has(r.id)) continue;
          if (weekBeforeOff && r.status_label === "WEEK_BEFORE") continue;
          const timeStr = r.test_time || "09:00";
          const reminderDate = new Date(`${r.test_date}T${timeStr}:00`);
          const diff = now - reminderDate;
          if (diff >= 0 && diff < 86400000) {
            notifiedRef.current.add(r.id);
            fireNotification(r);
            api.entities.TestReminder.update(r.id, { status: "DUE", status_label: "Due" }).catch(() => {});
          }
        }
      } catch {}
    };
    check();
    const interval = setInterval(check, 30000);
    return () => clearInterval(interval);
  }, [t, isAuthenticated]);

  return null;
}