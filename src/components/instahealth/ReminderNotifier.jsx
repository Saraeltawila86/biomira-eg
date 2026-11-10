import { useEffect, useRef } from "react";
import { api } from "@/api/client";
import { useAuth } from "@/lib/AuthContext";
import { useI18n } from "@/lib/i18n";

export default function ReminderNotifier() {
  const { t } = useI18n();
  const { isAuthenticated } = useAuth();
  const notifiedRef = useRef(new Set());

  useEffect(() => {
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }
  }, []);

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
      const title = t("schedule.testTime");
      const body = `${t("schedule.testTimeDesc")} ${r.marker_name}`;
      if ("Notification" in window && Notification.permission === "granted") {
        try {
          const n = new Notification(title, { body, tag: r.id, requireInteraction: true });
          n.onclick = () => { window.focus(); n.close(); };
        } catch {}
      }
      if ("vibrate" in navigator) {
        try { navigator.vibrate([200, 100, 200]); } catch {}
      }
      playSound();
    };

    const check = async () => {
      // Reminders belong to a signed-in account.
      if (!isAuthenticated) return;
      try {
        const reminders = await api.entities.TestReminder.filter({ status: "UPCOMING" }, "test_date", 50);
        const now = new Date();
        for (const r of reminders) {
          if (notifiedRef.current.has(r.id)) continue;
          const timeStr = r.test_time || "08:00";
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