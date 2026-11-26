// The "Plan retest" bottom sheet: every Priority Focus marker, pre-selected,
// grouped into lab visits and confirmed by the member before anything is
// written to the Calendar. Dates come from the timing table only — the AI is
// never asked.
import { useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronDown, Info, TriangleAlert, X } from "lucide-react";
import { useNavigate } from "@/lib/router";
import { useI18n } from "@/lib/i18n";
import { fillText, markerCount } from "@/lib/i18nCatalogue";
import { useToast } from "@/components/ui/use-toast";
import CategoryBadge from "./CategoryBadge";
import MarkerIcon from "./MarkerIcon";
import { useRetestFormat } from "@/lib/retestFormat";
import {
  addWeeksISO,
  buildRetestPackages,
  dateOf,
  isValidISODate,
  packageNeedsFasting
} from "@/lib/retest";
import { createRetestPackages, packageDescription } from "@/lib/retestClient";
import { askNotificationPermission, notificationPermission } from "@/lib/notifications";

const PILL_STYLES = {
  OPTIMAL: "bg-emerald-50 text-emerald-600",
  SLIGHTLY_OUTSIDE: "bg-amber-50 text-amber-600",
  NEEDS_ATTENTION: "bg-rose-50 text-rose-600",
  NOT_TESTED: "bg-slate-100 text-slate-500"
};

// Needs-attention markers are listed before slightly-outside ones.
const STATUS_RANK = { NEEDS_ATTENTION: 0, SLIGHTLY_OUTSIDE: 1, OPTIMAL: 2, NOT_TESTED: 3 };

const byStatus = (a, b) => (STATUS_RANK[a.status] ?? 3) - (STATUS_RANK[b.status] ?? 3);

function MarkerRow({ item, checked, onToggle, windowLabel, t, disabled, note, onOpenCalendar }) {
  const { marker, result, status, suggestion } = item;
  return (
    <div className="flex items-start gap-2.5 py-2">
      <input
        type="checkbox"
        className="mt-1.5 h-4 w-4 shrink-0 accent-[#00B2A4] disabled:opacity-40"
        checked={checked}
        disabled={disabled}
        onChange={() => onToggle?.(marker.id)}
        aria-label={marker.name}
      />
      <MarkerIcon marker={marker} size="sm" />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-slate-900 truncate" dir="auto">{marker.name}</span>
          <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-medium shrink-0 ${PILL_STYLES[status] || PILL_STYLES.NOT_TESTED}`}>
            {t(`status.${status}`)}
          </span>
        </div>
        <CategoryBadge category={marker.category} subcategory={marker.subcategory} className="mt-0.5" />
        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
          {result?.value != null && (
            <span className="font-medium text-slate-700">{result.value} {result.unit}</span>
          )}
          {suggestion?.start && (
            <span className="text-slate-400">{windowLabel(suggestion.start, suggestion.end, suggestion.windowDays)}</span>
          )}
          {note && <span className="font-medium text-slate-600">{note}</span>}
        </div>
        {onOpenCalendar && (
          <button onClick={onOpenCalendar} className="mt-1 text-[11px] font-semibold text-primary underline-offset-2 hover:underline">
            {t("retest.viewInCalendar")}
          </button>
        )}
      </div>
    </div>
  );
}

export default function PlanRetestSheet({ open, onClose, items = [], config, scheduled, onCreated }) {
  const { t, formatDate, lang } = useI18n();
  const { windowLabel, shortRange, day } = useRetestFormat();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [selected, setSelected] = useState(() => new Set());
  const [overrides, setOverrides] = useState({});
  const [whyOpen, setWhyOpen] = useState({});
  const [saving, setSaving] = useState(false);

  // A marker already inside an active package is shown as scheduled, not offered
  // again.
  const plannable = useMemo(() => items.filter((i) => !scheduled?.has?.(i.marker.id)), [items, scheduled]);
  const plannableKey = plannable.map((i) => i.marker.id).join("|");

  useEffect(() => {
    if (!open) return;
    setSelected(new Set(plannable.map((i) => i.marker.id)));
    setOverrides({});
    setWhyOpen({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, plannableKey]);

  const selectedItems = useMemo(() => plannable.filter((i) => selected.has(i.marker.id)), [plannable, selected]);
  const basePackages = useMemo(() => buildRetestPackages(selectedItems, config), [selectedItems, config]);
  const packages = basePackages.map((p) => ({ ...p, ...(overrides[p.id] || {}) }));

  // A selection change can regroup the packages; drop the edits of packages that
  // no longer exist.
  useEffect(() => {
    const ids = new Set(basePackages.map((p) => p.id));
    setOverrides((prev) => {
      const kept = Object.fromEntries(Object.entries(prev).filter(([key]) => ids.has(key)));
      return Object.keys(kept).length === Object.keys(prev).length ? prev : kept;
    });
  }, [basePackages]);

  if (!open) return null;

  const toggle = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const setDates = (pkg, key, value) => {
    const iso = String(value || "");
    if (!isValidISODate(iso)) return;
    setOverrides((prev) => {
      const current = { start: pkg.start, end: pkg.end, ...(prev[pkg.id] || {}) };
      const next = { ...current, [key]: iso };
      if (next.end < next.start) next.end = next.start;
      return { ...prev, [pkg.id]: next };
    });
  };

  // The minimum interval is a warning, never a block: the member stays in control.
  const earliestAllowed = (pkg) => {
    if (!config) return "";
    const dates = pkg.items
      .map((i) => addWeeksISO(dateOf(i.result?.test_date), config.minimumWeeks))
      .filter(isValidISODate);
    return dates.sort().pop() || "";
  };

  // The marker whose suggested start sets the package's date explains the window.
  const driverOf = (pkg) =>
    [...pkg.items].sort((a, b) => String(b.suggestion?.start || "").localeCompare(String(a.suggestion?.start || "")))[0];

  const confirm = async () => {
    if (!packages.length) return;
    setSaving(true);
    try {
      const payload = packages.map((p) => ({
        ...p,
        title: t("calendar.retestPackage"),
        items: p.items.map((i) => ({ marker: i.marker, status: i.status, result: i.result }))
      }));
      await createRetestPackages(payload, {
        config,
        descriptionFor: (p) =>
          packageDescription({
            names: p.items.map((i) => i.marker.name),
            fasting: packageNeedsFasting(p.items.map((i) => i.marker)),
            fastingNote: t("retest.fasting"),
            disclaimer: t("retest.note")
          })
      });
      toast({ title: t("retest.created"), description: fillText(t("retest.createdDesc"), { n: payload.length }) });
      // Right moment to ask: explain why, then show the browser prompt once.
      if (notificationPermission() === "default") {
        toast({ title: t("settings.notifications"), description: t("sched.permissionWhy") });
        askNotificationPermission();
      }
      onCreated?.();
      onClose();
    } catch (e) {
      toast({ title: e?.message || t("retest.created") });
    } finally {
      setSaving(false);
    }
  };

  const scheduledItems = items.filter((i) => scheduled?.has?.(i.marker.id));
  const hasAttention = [...selectedItems].some((i) => i.status === "NEEDS_ATTENTION");

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={t("retest.sheetTitle")}>
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full max-w-[430px] bg-white rounded-t-3xl flex flex-col max-h-[90vh]">
        <div className="px-5 pt-5 pb-3 border-b border-slate-100">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-slate-900">{t("retest.sheetTitle")}</h2>
            <button onClick={onClose} className="p-1 text-slate-400" aria-label={t("retest.cancel")}>
              <X className="w-5 h-5" />
            </button>
          </div>
          <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-500">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-400" />
            <span>{t("retest.note")}</span>
          </p>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {hasAttention && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-[11px] font-medium leading-relaxed text-rose-700">
              {t("retest.discussDoctor")}
            </p>
          )}

          {scheduledItems.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-1">
              {scheduledItems.map((item) => {
                const plan = scheduled.get(item.marker.id);
                return (
                  <MarkerRow
                    key={item.marker.id}
                    item={item}
                    checked={false}
                    disabled
                    t={t}
                    windowLabel={windowLabel}
                    note={fillText(t("retest.scheduled"), { range: shortRange(plan.start, plan.end) })}
                    onOpenCalendar={() => navigate(`/calendar?event=${plan.event.id}`)}
                  />
                );
              })}
            </div>
          )}

          {packages.length === 0 && (
            <p className="py-10 text-center text-sm text-slate-400">{t("retest.emptySheet")}</p>
          )}

          {packages.map((pkg) => {
            const markers = pkg.items.map((i) => i.marker);
            const fasting = packageNeedsFasting(markers);
            const earliest = earliestAllowed(pkg);
            const tooSoon = earliest && pkg.start < earliest;
            const driver = driverOf(pkg);
            return (
              <section key={pkg.id} className="rounded-2xl border border-slate-200 bg-white p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900">{fillText(t("retest.package"), { n: pkg.order })}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
                      <CalendarDays className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      {windowLabel(pkg.start, pkg.end, pkg.windowDays)}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                    {markerCount(pkg.items.length, lang)}
                  </span>
                </div>

                {fasting && (
                  <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-700">
                    {t("retest.fasting")}
                  </p>
                )}

                <div className="mt-1 divide-y divide-slate-50">
                  {[...pkg.items].sort(byStatus).map((item) => (
                    <MarkerRow
                      key={item.marker.id}
                      item={item}
                      checked
                      onToggle={toggle}
                      t={t}
                      windowLabel={windowLabel}
                    />
                  ))}
                </div>

                <div className="mt-2 grid grid-cols-2 gap-2">
                  <label className="text-[11px] font-medium text-slate-500">
                    {t("retest.startDate")}
                    <input
                      type="date"
                      value={pkg.start}
                      onChange={(e) => setDates(pkg, "start", e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#00B2A4]/30"
                    />
                  </label>
                  <label className="text-[11px] font-medium text-slate-500">
                    {t("retest.endDate")}
                    <input
                      type="date"
                      value={pkg.end}
                      min={pkg.start}
                      onChange={(e) => setDates(pkg, "end", e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#00B2A4]/30"
                    />
                  </label>
                </div>

                {tooSoon && (
                  <p className="mt-1.5 flex items-start gap-1.5 text-[11px] font-medium text-amber-700">
                    <TriangleAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{fillText(t("retest.minimumWarning"), { n: config?.minimumWeeks ?? "" })}</span>
                  </p>
                )}

                <button
                  onClick={() => setWhyOpen((prev) => ({ ...prev, [pkg.id]: !prev[pkg.id] }))}
                  className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-primary"
                  aria-expanded={Boolean(whyOpen[pkg.id])}
                >
                  <ChevronDown className={`w-3.5 h-3.5 transition ${whyOpen[pkg.id] ? "rotate-180" : ""}`} />
                  {t("retest.whyThisDate")}
                </button>
                {whyOpen[pkg.id] && (
                  <p className="mt-1 rounded-lg bg-slate-50 px-2.5 py-2 text-[11px] leading-relaxed text-slate-600">
                    {fillText(t("retest.whyBody"), {
                      date: day(driver?.suggestion?.lastDate),
                      weeks: driver?.suggestion?.weeks ?? "",
                      status: t(`status.${driver?.status}`),
                      start: day(pkg.start),
                      days: pkg.windowDays
                    })}
                  </p>
                )}
              </section>
            );
          })}
        </div>

        <div className="px-5 pb-5 pt-3 border-t border-slate-100 flex gap-2">
          <button onClick={onClose} className="flex-1 py-3 rounded-xl border border-slate-200 text-slate-600 font-medium text-sm">
            {t("retest.cancel")}
          </button>
          <button
            onClick={confirm}
            disabled={saving || !packages.length}
            className="flex-1 py-3 rounded-xl bg-primary text-white font-semibold text-sm disabled:opacity-50"
          >
            {t("retest.confirm")}
          </button>
        </div>
      </div>
    </div>
  );
}
