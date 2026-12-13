import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "@/lib/router";
import { CalendarDays, Camera, ChevronLeft, ChevronRight, FileUp, PenLine, Plus, Trash2, X } from "lucide-react";
import { api } from "@/api/client";
import AppLayout from "@/components/instahealth/AppLayout";
import TopBar from "@/components/instahealth/TopBar";
import UserAvatar from "@/components/instahealth/UserAvatar";
import MarkerIcon from "@/components/instahealth/MarkerIcon";
import ScheduleTestSheet from "@/components/instahealth/ScheduleTestSheet";
import RetestPackageSheet from "@/components/instahealth/RetestPackageSheet";
import ScheduleStatusChip, { SCHEDULE_STYLES } from "@/components/instahealth/ScheduleStatusChip";
import { ToastAction } from "@/components/ui/toast";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/lib/AuthContext";
import { useI18n } from "@/lib/i18n";
import { fillText, markerCount } from "@/lib/i18nCatalogue";
import { dateOf, dateFromISO, toISODate } from "@/lib/retest";
import {
  cancelRetestPackage,
  daysInWindow,
  loadResultsSince,
  loadRetestPackages,
  loadRetestRules,
  syncPackageStatuses
} from "@/lib/retestClient";
import {
  monthLoadRange,
  packageScheduleStatus,
  reportsByDate,
  singleScheduleStatus,
  swipeMonthStep
} from "@/lib/scheduleStatus";
import { useRetestFormat } from "@/lib/retestFormat";
import { formatResultTime } from "@/lib/resultTime";

// Reminder rows a package owns are not events of their own: they only fire the
// notification, so the list shows the package once.
const isPackage = (r) => r.kind === "RETEST_PACKAGE";
const isOwnReminder = (r) => r.kind === "RETEST_REMINDER";
const UNDO_MS = 5000;
const SOURCE_ICONS = { manual: PenLine, upload: FileUp, camera: Camera };

export default function Calendar() {
  const { t, formatDate, lang } = useI18n();
  const rtl = lang === "ar";
  const { shortRange } = useRetestFormat();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const [reminders, setReminders] = useState([]);
  const [packageItems, setPackageItems] = useState([]);
  const [statusResults, setStatusResults] = useState([]);
  const [monthResults, setMonthResults] = useState([]);
  const [retestRules, setRetestRules] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cursor, setCursor] = useState(() => new Date());
  const [slide, setSlide] = useState(0);
  const [filter, setFilter] = useState("ALL");
  const [selectedDay, setSelectedDay] = useState(null);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [hidden, setHidden] = useState(() => new Set());
  const [openPackage, setOpenPackage] = useState(null);
  const pending = useRef(new Map());
  const touch = useRef(null);
  const todayIso = toISODate(new Date());

  // Reminders are personal, so a guest sees the calendar with nothing on it.
  const loadReminders = () => {
    if (!isAuthenticated) {
      setReminders([]);
      setPackageItems([]);
      setLoading(false);
      return;
    }
    Promise.all([api.entities.TestReminder.list("test_date", 200), loadRetestPackages(), loadRetestRules()])
      .then(async ([rows, packages, rules]) => {
        const visible = (rows || []).filter((r) => !isOwnReminder(r));
        const results = await loadResultsSince(visible);
        setReminders(visible);
        setPackageItems(packages.items);
        setRetestRules(rules);
        setStatusResults(results);
        setLoading(false);
        // Stored status follows the computed one (Tested cancels reminders, passed = Overdue).
        syncPackageStatuses(packages.events, packages.items, results, todayIso).catch(() => null);
      })
      .catch(() => setLoading(false));
  };
  useEffect(() => { loadReminders(); }, []);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();

  // Report dots: only the visible month and its neighbours are loaded.
  const loadMonth = () => {
    if (!isAuthenticated) return;
    const { from, to } = monthLoadRange(year, month);
    api.entities.TestResult.filter({ test_date: { $gte: from, $lte: to } }, "-test_date", 2000)
      .then((rows) => setMonthResults(rows || []))
      .catch(() => null);
  };
  useEffect(loadMonth, [year, month, isAuthenticated]);

  // Live: a result added, re-dated or deleted anywhere refreshes dots and statuses.
  useEffect(() => {
    if (!isAuthenticated) return;
    let timer;
    const unsubscribe = api.entities.TestResult.subscribe(() => {
      clearTimeout(timer);
      timer = setTimeout(() => { loadMonth(); loadReminders(); }, 400);
    });
    return () => { clearTimeout(timer); unsubscribe(); };
  }, [isAuthenticated, year, month]);

  // Any delete still inside its undo time is completed when leaving the screen.
  useEffect(() => () => {
    for (const [, entry] of pending.current) { clearTimeout(entry.timer); entry.commit(); }
    pending.current.clear();
  }, []);

  const itemsByEvent = useMemo(() => {
    const map = new Map();
    for (const item of packageItems) {
      if (!map.has(item.event_id)) map.set(item.event_id, []);
      map.get(item.event_id).push(item);
    }
    return map;
  }, [packageItems]);

  const infoOf = (r) =>
    isPackage(r)
      ? packageScheduleStatus({ event: r, items: itemsByEvent.get(r.id) || [], results: statusResults, today: todayIso })
      : singleScheduleStatus({ reminder: r, results: statusResults, today: todayIso });

  const rows = reminders.filter((r) => !hidden.has(r.id)).map((r) => ({ r, info: infoOf(r) }));
  const shownRows = filter === "ALL" ? rows : rows.filter((x) => x.info.status === filter);

  // Days of each scheduled time frame, by status.
  const barsByDay = new Map();
  for (const { r, info } of rows) {
    const days = isPackage(r) ? daysInWindow(info.start, info.end) : [info.start];
    for (const iso of days) {
      if (!iso) continue;
      if (!barsByDay.has(iso)) barsByDay.set(iso, new Set());
      barsByDay.get(iso).add(info.status);
    }
  }
  const reports = useMemo(() => reportsByDate(monthResults), [monthResults]);

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = new Date();
  const isThisMonth = today.getFullYear() === year && today.getMonth() === month;
  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  const isoFor = (d) => toISODate(new Date(year, month, d));

  const changeMonth = (step) => {
    if (!step) return;
    setSlide(step);
    setSelectedDay(null);
    setCursor((c) => new Date(c.getFullYear(), c.getMonth() + step, 1));
  };
  // Swipes on the month grid change the month and never reach the page-level tab swipe.
  const onTouchStart = (e) => {
    e.stopPropagation();
    const p = e.touches[0];
    touch.current = { x: p.clientX, y: p.clientY };
  };
  const onTouchEnd = (e) => {
    e.stopPropagation();
    if (!touch.current) return;
    const p = e.changedTouches[0];
    changeMonth(swipeMonthStep(p.clientX - touch.current.x, p.clientY - touch.current.y, { rtl }));
    touch.current = null;
  };

  // A retest chip on the Dashboard opens the package it came from.
  const openId = params.get("event");
  useEffect(() => {
    if (!openId) return;
    const found = reminders.find((r) => isPackage(r) && r.id === openId);
    if (found) setOpenPackage(found);
  }, [openId, reminders]);

  const confirmDelete = () => {
    const row = deleteTarget;
    if (!row) return;
    setDeleteTarget(null);
    setHidden((prev) => new Set(prev).add(row.id));
    const commit = async () => {
      try {
        // Only the schedule, its calendar event and its reminders go; results stay.
        if (isPackage(row)) await cancelRetestPackage(row);
        else await api.entities.TestReminder.delete(row.id);
        api.privacy.logAudit("schedule_deleted", isPackage(row) ? "retest_package" : "scheduled_test");
      } catch {
        setHidden((prev) => { const next = new Set(prev); next.delete(row.id); return next; });
      }
    };
    const timer = setTimeout(async () => {
      pending.current.delete(row.id);
      await commit();
      loadReminders();
    }, UNDO_MS);
    pending.current.set(row.id, { timer, commit });
    const undo = () => {
      const entry = pending.current.get(row.id);
      if (!entry) return;
      clearTimeout(entry.timer);
      pending.current.delete(row.id);
      setHidden((prev) => { const next = new Set(prev); next.delete(row.id); return next; });
    };
    toast({
      title: t("sched.deleted"),
      duration: UNDO_MS,
      action: <ToastAction altText={t("sched.undo")} onClick={undo}>{t("sched.undo")}</ToastAction>
    });
  };

  const dayReports = selectedDay ? reports.get(selectedDay) || [] : [];
  const deleteInfo = deleteTarget ? infoOf(deleteTarget) : null;
  const PrevIcon = rtl ? ChevronRight : ChevronLeft;
  const NextIcon = rtl ? ChevronLeft : ChevronRight;
  const slideClass = slide === 0 ? "" : (slide > 0) !== rtl ? "slide-in-from-right-8" : "slide-in-from-left-8";

  return (
    <AppLayout>
      <TopBar right={<UserAvatar onClick={() => navigate("/settings")} />} />
      <div className="px-4 pt-4 pb-6">
        <h1 className="text-2xl font-bold text-slate-900">{t("calendar.title")}</h1>

        <div className="mt-4 bg-white rounded-2xl p-4 overflow-hidden">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-1">
              <button onClick={() => changeMonth(-1)} aria-label={t("sched.prevMonth")} className="p-2 -m-1 rounded-lg text-slate-500 hover:bg-slate-50">
                <PrevIcon className="w-5 h-5" />
              </button>
              <span className="font-semibold text-slate-900 min-w-[8.5rem] text-center">{formatDate(cursor, { month: "long", year: "numeric" })}</span>
              <button onClick={() => changeMonth(1)} aria-label={t("sched.nextMonth")} className="p-2 -m-1 rounded-lg text-slate-500 hover:bg-slate-50">
                <NextIcon className="w-5 h-5" />
              </button>
            </div>
            {!isThisMonth && (
              <button
                onClick={() => { setSlide(0); setSelectedDay(null); setCursor(new Date()); }}
                className="text-xs text-primary font-medium px-2 py-1 rounded-lg bg-blue-50"
              >
                {t("calendar.today")}
              </button>
            )}
          </div>
          <div
            key={`${year}-${month}`}
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
            style={{ touchAction: "pan-y" }}
            className={`grid grid-cols-7 gap-1 text-center ${slide ? `animate-in fade-in duration-300 ${slideClass}` : ""}`}
          >
            {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
              <span key={i} className="text-xs text-slate-400 font-medium py-1">{d}</span>
            ))}
            {cells.map((d, i) => {
              if (!d) return <div key={i} />;
              const iso = isoFor(d);
              const bars = [...(barsByDay.get(iso) || [])];
              const hasReport = reports.has(iso);
              const isToday = isThisMonth && d === today.getDate();
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => setSelectedDay(hasReport ? iso : null)}
                  className="flex flex-col items-center py-1 rounded-lg"
                  aria-label={formatDate(dateFromISO(iso), { day: "numeric", month: "long" })}
                >
                  <span className={`w-8 h-8 flex items-center justify-center rounded-full text-sm ${
                    isToday ? "bg-primary text-white font-semibold" : selectedDay === iso ? "ring-2 ring-report-dot text-slate-900" : "text-slate-700"
                  }`}>{d}</span>
                  <span className="mt-0.5 flex h-1 w-7 gap-0.5" aria-hidden="true">
                    {bars.map((s) => <span key={s} className={`h-1 flex-1 rounded-full ${SCHEDULE_STYLES[s].bar}`} />)}
                  </span>
                  <span className={`mt-0.5 w-1.5 h-1.5 rounded-full ${hasReport ? "bg-report-dot" : "bg-transparent"}`} aria-hidden="true" />
                </button>
              );
            })}
          </div>

          <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-slate-600" aria-label={t("sched.legend")}>
            {["UPCOMING", "TESTED", "MISSED"].map((s) => {
              const { Icon, bar, icon } = SCHEDULE_STYLES[s];
              return (
                <span key={s} className="inline-flex items-center gap-1.5">
                  <span className={`h-1 w-4 rounded-full ${bar}`} />
                  <Icon className={`w-3.5 h-3.5 ${icon}`} />
                  {t(`sched.${s}`)}
                </span>
              );
            })}
            <span className="inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-report-dot" />
              {t("sched.reportDot")}
            </span>
          </div>
        </div>

        <h2 className="font-bold text-slate-900 mt-6 mb-3">{t("calendar.upcoming")}</h2>
        <div className="flex gap-2 mb-3 overflow-x-auto pb-1" role="tablist">
          {["ALL", "UPCOMING", "TESTED", "MISSED"].map((f) => (
            <button
              key={f}
              role="tab"
              aria-selected={filter === f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border whitespace-nowrap ${
                filter === f ? "bg-primary text-white border-primary" : "bg-white text-slate-600 border-slate-200"
              }`}
            >
              {f === "ALL" ? t("sched.all") : t(`sched.${f}`)}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="space-y-3">{[1, 2, 3].map(i => <div key={i} className="h-16 bg-white rounded-2xl animate-pulse" />)}</div>
        ) : rows.length === 0 ? (
          <div className="bg-white rounded-2xl p-6 text-center text-sm text-slate-400">{t("calendar.none")}</div>
        ) : shownRows.length === 0 ? (
          <div className="bg-white rounded-2xl p-6 text-center text-sm text-slate-400">{t("sched.noneFiltered")}</div>
        ) : (
          <div className="space-y-2.5">
            {shownRows.map(({ r, info }) => {
              const pkg = isPackage(r);
              const count = pkg ? (itemsByEvent.get(r.id) || []).length : 0;
              return (
                <div key={r.id} className="w-full bg-white border border-slate-200 rounded-2xl flex items-center gap-1 select-none">
                  <button
                    onClick={() => pkg && setOpenPackage(r)}
                    className="flex-1 min-w-0 p-3.5 flex items-center gap-3 text-start"
                  >
                    {pkg ? (
                      <span className="w-9 h-9 rounded-xl bg-violet-100 flex items-center justify-center shrink-0">
                        <CalendarDays className="w-5 h-5 text-violet-600" />
                      </span>
                    ) : (
                      <MarkerIcon marker={{ name: r.marker_name }} size="sm" />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-slate-900 text-sm truncate">{pkg ? t("calendar.retestPackage") : r.marker_name}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {pkg ? shortRange(info.start, info.end) : formatDate(r.test_date, { month: "short", day: "numeric", year: "numeric" })}
                        {pkg && count > 0 && ` · ${markerCount(count, lang)}`}
                        {!pkg && r.test_time ? ` • ${r.test_time}` : ""}
                      </p>
                      <ScheduleStatusChip info={info} className="mt-1.5" />
                    </div>
                  </button>
                  <button
                    onClick={() => setDeleteTarget(r)}
                    aria-label={t("sched.deleteRow")}
                    className="w-12 h-12 me-1 shrink-0 flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-50"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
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
        scheduleInfo={openPackage ? infoOf(openPackage) : null}
        onClose={() => setOpenPackage(null)}
        onUpdated={loadReminders}
      />

      {selectedDay && dayReports.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setSelectedDay(null)} />
          <div className="relative w-full max-w-[430px] bg-white rounded-t-3xl p-5 pb-8 animate-in slide-in-from-bottom-8 duration-200">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-slate-900">
                {fillText(t("sched.dayReports"), { date: formatDate(dateFromISO(selectedDay), { day: "numeric", month: "long", year: "numeric" }) })}
              </h2>
              <button onClick={() => setSelectedDay(null)} className="p-1 text-slate-400" aria-label={t("calendar.cancelDelete")}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2">
              {dayReports.map((rep, i) => {
                const Icon = SOURCE_ICONS[rep.source];
                return (
                  <button
                    key={i}
                    onClick={() => navigate("/history")}
                    className="w-full flex items-center gap-3 p-3 rounded-2xl border border-slate-200 text-start hover:bg-slate-50"
                  >
                    <span className="w-9 h-9 rounded-xl bg-report-dot/10 flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5 text-report-dot" />
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-semibold text-slate-900">{t(`sched.src.${rep.source}`)}</span>
                      <span className="block text-xs text-slate-500">{fillText(t("sched.resultsCount"), { n: rep.count })}</span>
                      {rep.times?.length > 0 && <span className="block text-[11px] text-slate-400">{rep.times.map((item) => formatResultTime(item, t, lang)).join(" · ")}</span>}
                    </span>
                    <span className="text-xs font-semibold text-primary whitespace-nowrap">{t("sched.viewReport")}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6" role="alertdialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDeleteTarget(null)} />
          <div className="relative bg-white rounded-2xl p-6 w-full max-w-xs text-center">
            <div className="w-12 h-12 rounded-full bg-rose-50 flex items-center justify-center mx-auto mb-3">
              <Trash2 className="w-6 h-6 text-rose-500" />
            </div>
            <p className="font-semibold text-slate-900 mb-1">{t("sched.deleteTitle")}</p>
            <p className="text-sm text-slate-500">{t("sched.deleteDesc")}</p>
            {deleteInfo?.status === "TESTED" && <p className="text-xs text-slate-400 mt-1">{t("sched.deleteTestedNote")}</p>}
            <div className="flex gap-2 mt-5">
              <button onClick={() => setDeleteTarget(null)} className="flex-1 py-3 rounded-xl border border-slate-200 text-slate-600 font-medium text-sm">{t("calendar.cancelDelete")}</button>
              <button onClick={confirmDelete} className="flex-1 py-3 rounded-xl bg-rose-500 text-white font-semibold text-sm">{t("calendar.delete")}</button>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
