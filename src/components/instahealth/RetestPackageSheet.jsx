// One retest package, opened from the Calendar: its markers with the status each
// one had when it was planned, and the three things a member can do with it —
// move the window, change the markers, or cancel it.
import { useEffect, useState } from "react";
import { CalendarDays, Check, TriangleAlert, X } from "lucide-react";
import { api } from "@/api/client";
import { useI18n } from "@/lib/i18n";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/lib/AuthContext";
import CategoryBadge from "./CategoryBadge";
import MarkerIcon from "./MarkerIcon";
import MarkerPicker from "./MarkerPicker";
import ScheduleStatusChip from "./ScheduleStatusChip";
import { useRetestFormat } from "@/lib/retestFormat";
import { catalogueMarkers, linkResults } from "@/lib/catalogue";
import { statusForResult } from "@/lib/referenceRange";
import { dateOf, isValidISODate, packageNeedsFasting } from "@/lib/retest";
import {
  addMarkerToPackage,
  cancelRetestPackage,
  packageDescription,
  removeMarkerFromPackage,
  updateRetestPackage
} from "@/lib/retestClient";
import { loadMarkers } from "@/lib/catalogueClient";

const PILL_STYLES = {
  OPTIMAL: "bg-emerald-50 text-emerald-600",
  SLIGHTLY_OUTSIDE: "bg-amber-50 text-amber-600",
  NEEDS_ATTENTION: "bg-rose-50 text-rose-600",
  NOT_TESTED: "bg-slate-100 text-slate-500"
};

const STATUS_LABELS = { UPCOMING: "retest.upcoming", DUE: "retest.chipDue", OVERDUE: "retest.overdue", COMPLETED: "retest.completed" };

export default function RetestPackageSheet({ open, onClose, event, items = [], config, onUpdated, scheduleInfo = null }) {
  const { t } = useI18n();
  const { windowLabel } = useRetestFormat();
  const { user } = useAuth();
  const { toast } = useToast();
  const [markers, setMarkers] = useState([]);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [editing, setEditing] = useState(false);
  const [managing, setManaging] = useState(false);
  const [askCancel, setAskCancel] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    loadMarkers().then((all) => setMarkers(catalogueMarkers(all))).catch(() => setMarkers([]));
  }, [open]);

  useEffect(() => {
    if (!open || !event) return;
    setStart(event.start_date || dateOf(event.test_date));
    setEnd(event.end_date || dateOf(event.test_date));
    setEditing(false);
    setManaging(false);
    setAskCancel(false);
  }, [open, event?.id]);

  if (!open || !event) return null;

  const names = items.map((i) => i.marker_name).filter(Boolean);
  const fasting = packageNeedsFasting(items.map((i) => markers.find((m) => m.id === i.marker_id)).filter(Boolean));
  const descriptionFor = (list) =>
    packageDescription({
      names: list,
      fasting,
      fastingNote: t("retest.fasting"),
      disclaimer: t("retest.note")
    });

  const run = async (fn, message) => {
    setBusy(true);
    try {
      await fn();
      if (message) toast({ title: message });
      onUpdated?.();
    } catch (e) {
      toast({ title: e?.message || t("retest.changesSaved") });
    } finally {
      setBusy(false);
    }
  };

  const saveDates = () =>
    run(async () => {
      await updateRetestPackage(event, { start, end, config, description: descriptionFor(names) });
    }, t("retest.changesSaved"));

  const addMarker = (marker) =>
    run(async () => {
      // The added marker carries the status and value seen on it right now.
      const rows = await api.entities.TestResult.filter({ created_by_id: user?.id }, { sort: "-test_date", limit: 500 });
      const linked = linkResults(markers, rows.items || []);
      const latest = linked.latest.get(marker.id) || null;
      await addMarkerToPackage(event, {
        marker,
        status: latest ? statusForResult(latest, marker) : "NOT_TESTED",
        result: latest,
        config,
        description: descriptionFor([...names, marker.name])
      });
    }, t("retest.markerAdded"));

  const removeItem = (item) =>
    run(async () => {
      const result = await removeMarkerFromPackage(event, item);
      if (result.closed) onClose();
    }, t("retest.changesSaved"));

  const cancel = () =>
    run(async () => {
      await cancelRetestPackage(event);
      onClose();
    }, t("retest.changesSaved"));

  const statusLabel = STATUS_LABELS[event.status] ? t(STATUS_LABELS[event.status]) : event.status_label || event.status;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={t("calendar.retestPackage")}>
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full max-w-[430px] bg-white rounded-t-3xl flex flex-col max-h-[90vh]">
        <div className="px-5 pt-5 pb-3 border-b border-slate-100">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-violet-700">
                <CalendarDays className="w-3.5 h-3.5" />
                {t("calendar.retestPackage")}
              </p>
              <h2 className="mt-1 text-lg font-bold text-slate-900">{windowLabel(start, end, undefined)}</h2>
            </div>
            <div className="flex items-center gap-2">
              {scheduleInfo ? (
                <ScheduleStatusChip info={scheduleInfo} />
              ) : (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">{statusLabel}</span>
              )}
              <button onClick={onClose} className="p-1 text-slate-400" aria-label={t("retest.cancel")}>
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
          {fasting && (
            <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-700">{t("retest.fasting")}</p>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          <div className="rounded-2xl border border-slate-200 divide-y divide-slate-50">
            {items.map((item) => {
              const marker = markers.find((m) => m.id === item.marker_id);
              const progress = scheduleInfo?.perMarker?.find((p) => p.item.id === item.id);
              return (
                <div key={item.id} className="flex items-center gap-2.5 p-3">
                  <MarkerIcon marker={marker || { name: item.marker_name }} size="sm" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate" dir="auto">{item.marker_name}</p>
                    {marker && <CategoryBadge category={marker.category} subcategory={marker.subcategory} className="mt-0.5" />}
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                      {item.value != null && <span className="font-medium text-slate-700">{item.value} {item.unit}</span>}
                      {item.status && (
                        <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-medium ${PILL_STYLES[item.status] || PILL_STYLES.NOT_TESTED}`}>
                          {t(`status.${item.status}`)}
                        </span>
                      )}
                      {progress ? (
                        <span className={`font-semibold ${progress.done ? "text-sched-tested" : "text-sched-upcoming"}`}>
                          {progress.done ? `✓ ${t("sched.done")}` : t("sched.pending")}
                        </span>
                      ) : item.state === "DONE" && <span className="font-semibold text-emerald-600">{t("retest.done")}</span>}
                      {item.state === "REMOVED" && <span className="font-semibold text-slate-500">{t("retest.removed")}</span>}
                    </div>
                  </div>
                  {managing && item.state === "ACTIVE" && (
                    <button
                      onClick={() => removeItem(item)}
                      disabled={busy}
                      className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-rose-600 disabled:opacity-40"
                    >
                      {t("calendar.delete")}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {managing && (
            <div>
              <p className="text-xs font-semibold text-slate-700">{t("retest.addMarker")}</p>
              <MarkerPicker markers={markers} value="" onChange={addMarker} placeholder={t("manual.pickMarker")} />
            </div>
          )}

          {editing && (
            <div className="rounded-2xl border border-slate-200 p-3">
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[11px] font-medium text-slate-500">
                  {t("retest.startDate")}
                  <input
                    type="date"
                    value={start}
                    onChange={(e) => setStart(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#00B2A4]/30"
                  />
                </label>
                <label className="text-[11px] font-medium text-slate-500">
                  {t("retest.endDate")}
                  <input
                    type="date"
                    value={end}
                    min={isValidISODate(start) ? start : undefined}
                    onChange={(e) => setEnd(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#00B2A4]/30"
                  />
                </label>
              </div>
            </div>
          )}

          <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-500">
            <TriangleAlert className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-400" />
            <span>{t("retest.note")}</span>
          </p>
        </div>

        <div className="px-5 pb-5 pt-3 border-t border-slate-100 space-y-2">
          {askCancel ? (
            <>
              <p className="text-sm font-semibold text-slate-900">{t("retest.cancelPackageQuestion")}</p>
              <p className="text-[11px] text-slate-500">{t("retest.cancelPackageDesc")}</p>
              <div className="flex gap-2">
                <button onClick={() => setAskCancel(false)} className="flex-1 py-3 rounded-xl border border-slate-200 text-slate-600 font-medium text-sm">
                  {t("retest.cancel")}
                </button>
                <button onClick={cancel} disabled={busy} className="flex-1 py-3 rounded-xl bg-rose-500 text-white font-semibold text-sm disabled:opacity-50">
                  {t("retest.cancelPackage")}
                </button>
              </div>
            </>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => { setManaging(false); setEditing((v) => !v); }}
                className="flex-1 min-w-[120px] py-2.5 rounded-xl border border-slate-200 text-slate-700 font-medium text-xs"
              >
                {t("retest.editTimeFrame")}
              </button>
              <button
                onClick={() => { setEditing(false); setManaging((v) => !v); }}
                className="flex-1 min-w-[120px] py-2.5 rounded-xl border border-slate-200 text-slate-700 font-medium text-xs"
              >
                {t("retest.addRemoveMarkers")}
              </button>
              <button
                onClick={() => setAskCancel(true)}
                className="flex-1 min-w-[120px] py-2.5 rounded-xl border border-rose-200 text-rose-600 font-medium text-xs"
              >
                {t("retest.cancelPackage")}
              </button>
            </div>
          )}
          {editing && !askCancel && (
            <button onClick={saveDates} disabled={busy} className="w-full py-3 rounded-xl bg-primary text-white font-semibold text-sm disabled:opacity-50">
              <Check className="inline w-4 h-4 -mt-0.5 me-1" />
              {t("retest.saveChanges")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
