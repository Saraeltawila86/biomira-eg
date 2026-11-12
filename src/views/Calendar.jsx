import { useEffect, useState, useRef } from "react";
import { useNavigate, useSearchParams } from "@/lib/router";
import { CalendarDays, Plus, Trash2 } from "lucide-react";
import { api } from "@/api/client";
import AppLayout from "@/components/instahealth/AppLayout";
import TopBar from "@/components/instahealth/TopBar";
import UserAvatar from "@/components/instahealth/UserAvatar";
import MarkerIcon from "@/components/instahealth/MarkerIcon";
import ScheduleTestSheet from "@/components/instahealth/ScheduleTestSheet";
import RetestPackageSheet from "@/components/instahealth/RetestPackageSheet";
import { useAuth } from "@/lib/AuthContext";
import { useI18n } from "@/lib/i18n";
import { fillText } from "@/lib/i18nCatalogue";
import { dateOf, dateFromISO } from "@/lib/retest";
import { daysInWindow, loadRetestPackages, loadRetestRules, markOverduePackages } from "@/lib/retestClient";
import { useRetestFormat } from "@/lib/retestFormat";

// Reminder rows a package owns are not events of their own: they only fire the
// notification, so the list shows the package once.
const isPackage = (r) => r.kind === "RETEST_PACKAGE";
const isOwnReminder = (r) => r.kind === "RETEST_REMINDER";

const PACKAGE_STATUS_LABELS = { UPCOMING: "retest.upcoming", DUE: "retest.chipDue", OVERDUE: "retest.overdue", COMPLETED: "retest.completed" };

export default function Calendar() {
  const { t, formatDate } = useI18n();
  const { shortRange } = useRetestFormat();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { isAuthenticated } = useAuth();
  const [reminders, setReminders] = useState([]);
  const [packageItems, setPackageItems] = useState([]);
  const [retestRules, setRetestRules] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cursor, setCursor] = useState(new Date());
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [openPackage, setOpenPackage] = useState(null);
  const pressTimer = useRef(null);

  // Reminders are personal, so a guest sees the calendar with nothing on it.
  const loadReminders = () => {
    if (!isAuthenticated) {
      setReminders([]);
      setPackageItems([]);
      setLoading(false);
      return;
    }
    Promise.all([api.entities.TestReminder.list("test_date", 200), loadRetestPackages(), loadRetestRules()])
      .then(([rows, packages, rules]) => {
        setReminders((rows || []).filter((r) => !isOwnReminder(r)));
        setPackageItems(packages.items);
        setRetestRules(rules);
        // A window that has passed without a result reads as Overdue.
        markOverduePackages(packages.events, dateOf(new Date())).catch(() => null);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };
  useEffect(() => { loadReminders(); }, []);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = new Date();
  const isThisMonth = today.getFullYear() === year && today.getMonth() === month;

  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  // A package marks every day of its window, a single reminder only its own day.
  const reminderDates = new Set();
  for (const r of reminders) {
    if (isPackage(r)) {
      for (const iso of daysInWindow(r.start_date || dateOf(r.test_date), r.end_date)) {
        const d = dateFromISO(iso);
        if (d && d.getFullYear() === year && d.getMonth() === month) reminderDates.add(d.getDate());
      }
      continue;
    }
    const d = dateFromISO(dateOf(r.test_date));
    if (d && d.getFullYear() === year && d.getMonth() === month) reminderDates.add(d.getDate());
  }

  const itemsByEvent = new Map();
  for (const item of packageItems) {
    if (!itemsByEvent.has(item.event_id)) itemsByEvent.set(item.event_id, []);
    itemsByEvent.get(item.event_id).push(item);
  }

  // A retest chip on the Dashboard opens the package it came from.
  const openId = params.get("event");
  useEffect(() => {
    if (!openId) return;
    const found = reminders.find((r) => isPackage(r) && r.id === openId);
    if (found) setOpenPackage(found);
  }, [openId, reminders]);

  const handlePressStart = (r) => {
    if (isPackage(r)) return;
    pressTimer.current = setTimeout(() => setDeleteTarget(r), 500);
  };
  const handlePressEnd = () => clearTimeout(pressTimer.current);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.entities.TestReminder.delete(deleteTarget.id);
      setDeleteTarget(null);
      loadReminders();
    } finally {
      setDeleting(false);
    }
  };

  const packageStatus = (r) =>
    PACKAGE_STATUS_LABELS[r.status] ? t(PACKAGE_STATUS_LABELS[r.status]) : r.status_label || r.status;

  return (
    <AppLayout>
      <TopBar right={
        <UserAvatar onClick={() => navigate("/settings")} />
      } />
      <div className="px-4 pt-4 pb-6">
        <h1 className="text-2xl font-bold text-slate-900">{t("calendar.title")}</h1>

        <div className="mt-4 bg-white rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="font-semibold text-slate-900">{formatDate(cursor, { month: "long", year: "numeric" })}</span>
            <button onClick={() => setCursor(new Date())} className="text-xs text-primary font-medium px-2 py-1 rounded-lg bg-blue-50">{t("calendar.today")}</button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center">
            {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
              <span key={i} className="text-xs text-slate-400 font-medium py-1">{d}</span>
            ))}
            {cells.map((d, i) => (
              <div key={i} className="flex flex-col items-center py-1.5">
                {d && (
                  <>
                    <span className={`w-8 h-8 flex items-center justify-center rounded-full text-sm ${
                      isThisMonth && d === today.getDate() ? "bg-primary text-white font-semibold" : "text-slate-700"
                    }`}>{d}</span>
                    {reminderDates.has(d) && <span className="w-1.5 h-1.5 rounded-full bg-rose-500 mt-0.5" />}
                  </>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between mt-6 mb-3">
          <h2 className="font-bold text-slate-900">{t("calendar.upcoming")}</h2>
          <span className="text-xs text-slate-400">{t("calendar.holdToDelete")}</span>
        </div>

        {loading ? (
          <div className="space-y-3">{[1, 2, 3].map(i => <div key={i} className="h-16 bg-white rounded-2xl animate-pulse" />)}</div>
        ) : reminders.length === 0 ? (
          <div className="bg-white rounded-2xl p-6 text-center text-sm text-slate-400">{t("calendar.none")}</div>
        ) : (
          <div className="space-y-2.5">
            {reminders.map(r => {
              if (isPackage(r)) {
                const start = r.start_date || dateOf(r.test_date);
                const end = r.end_date || start;
                const count = (itemsByEvent.get(r.id) || []).length;
                return (
                  <button
                    key={r.id}
                    onClick={() => setOpenPackage(r)}
                    className="w-full bg-violet-50 border border-violet-200 rounded-2xl p-3.5 flex items-center gap-3 text-start select-none"
                  >
                    <span className="w-9 h-9 rounded-xl bg-violet-100 flex items-center justify-center shrink-0">
                      <CalendarDays className="w-5 h-5 text-violet-600" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-slate-900 text-sm truncate">{t("calendar.retestPackage")}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {shortRange(start, end)}
                        {count > 0 && ` · ${fillText(t("retest.markersInPackage"), { n: count })}`}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-violet-100 text-violet-700 whitespace-nowrap">
                      {packageStatus(r)}
                    </span>
                  </button>
                );
              }
              return (
                <div key={r.id} className="bg-white rounded-2xl p-3.5 flex items-center gap-3 select-none"
                  onTouchStart={() => handlePressStart(r)} onTouchEnd={handlePressEnd} onTouchMove={handlePressEnd}
                  onMouseDown={() => handlePressStart(r)} onMouseUp={handlePressEnd} onMouseLeave={handlePressEnd}
                >
                  <MarkerIcon name={r.marker_name} />
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-slate-900 text-sm">{r.marker_name}</p>
                    <p className="text-xs text-slate-400">
                      {formatDate(r.test_date, { month: "short", day: "numeric", year: "numeric" })}
                      {r.test_time ? ` • ${r.test_time}` : ""}
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-blue-50 text-primary whitespace-nowrap">
                    {r.status_label || r.status}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        <button
          onClick={() => {
            if (!isAuthenticated) {
              navigate(`/login?returnTo=${encodeURIComponent("/calendar")}`);
              return;
            }
            setScheduleOpen(true);
          }}
          className="w-full mt-6 py-3.5 rounded-xl bg-primary text-white font-semibold flex items-center justify-center gap-2"
        >
          <Plus className="w-5 h-5" /> {t("calendar.schedule")}
        </button>
      </div>
      <ScheduleTestSheet open={scheduleOpen} onClose={() => setScheduleOpen(false)} onSaved={loadReminders} />

      <RetestPackageSheet
        open={Boolean(openPackage)}
        event={openPackage}
        items={openPackage ? itemsByEvent.get(openPackage.id) || [] : []}
        config={retestRules?.config}
        onClose={() => setOpenPackage(null)}
        onUpdated={loadReminders}
      />

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDeleteTarget(null)} />
          <div className="relative bg-white rounded-2xl p-6 w-full max-w-xs text-center">
            <div className="w-12 h-12 rounded-full bg-rose-50 flex items-center justify-center mx-auto mb-3">
              <Trash2 className="w-6 h-6 text-rose-500" />
            </div>
            <p className="font-semibold text-slate-900 mb-1">{t("calendar.deleteReminder")}</p>
            <p className="text-sm text-slate-400 mb-5">{deleteTarget.marker_name}</p>
            <div className="flex gap-2">
              <button onClick={() => setDeleteTarget(null)} className="flex-1 py-3 rounded-xl border border-slate-200 text-slate-600 font-medium text-sm">{t("calendar.cancelDelete")}</button>
              <button onClick={confirmDelete} disabled={deleting} className="flex-1 py-3 rounded-xl bg-rose-500 text-white font-semibold text-sm disabled:opacity-50">{t("calendar.delete")}</button>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
