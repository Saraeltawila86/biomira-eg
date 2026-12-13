import { useEffect, useState } from "react";
import { AlertTriangle, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { fillText } from "@/lib/i18nCatalogue";
import { sameIdenticalReportResult } from "@/lib/duplicates";
import { sameDayMeasurementsConflict } from "@/lib/resultTime";
import ResultTimeFields from "@/components/ResultTimeFields";
import ResultMeta from "@/components/ResultMeta";

function sourceOf(result, t) {
  if (result?.attachment_url) return `${t("duplicate.report")}: ${String(result.attachment_url).split("/").pop()}`;
  const source = result?.source || "MANUAL";
  return `${t("duplicate.source")}: ${t(`duplicate.source.${source}`)}`;
}

/** Inline same-day review; no modal hides the row being corrected. */
export default function DuplicateResolutionDialog({ pair, markerName, busy = false, onKeep, onKeepBoth, onCancel }) {
  const { t, formatDate, lang } = useI18n();
  const [draft, setDraft] = useState(null);
  const [editing, setEditing] = useState(false);
  const [confirmSide, setConfirmSide] = useState(null);
  useEffect(() => {
    setDraft(pair ? { a: { ...pair.a }, b: { ...pair.b } } : null);
    setEditing(false);
    setConfirmSide(null);
  }, [pair]);
  if (!pair || !draft) return null;
  const date = draft.a?.test_date || pair.date || "";
  const name = markerName || (lang === "ar" ? draft.a?.matched_marker_name_ar || draft.a?.marker_name_ar : null) || draft.a?.matched_marker_name || draft.a?.marker_name || "";
  const identical = sameIdenticalReportResult(draft.a, draft.b);
  const conflict = sameDayMeasurementsConflict(draft.a, draft.b);
  const note = fillText(t("duplicate.note"), {
    marker: name,
    date: formatDate(date, { day: "numeric", month: "short", year: "numeric" }),
  });
  const update = (side, result) => setDraft((current) => ({ ...current, [side]: result }));
  const choose = (side) => {
    if (identical) onKeep(side, draft);
    else setConfirmSide(side);
  };

  const side = (result, sideName) => (
    <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <p className="text-xs font-semibold text-slate-500">{sideName === "a" ? t("duplicate.first") : t("duplicate.other")}</p>
      <p className="mt-1 text-lg font-bold text-heading" dir="ltr">{result?.value} {result?.unit}</p>
      <ResultMeta result={result} showDate={false} className="mt-1 text-[11px] text-slate-500" />
      <p className="mt-1 break-words text-[11px] leading-relaxed text-slate-500" dir="auto">{sourceOf(result, t)}</p>
      {editing && (
        <div className="mt-3">
          <ResultTimeFields result={result} onChange={(next) => update(sideName, next)} compact showContext={false} />
        </div>
      )}
      <button
        type="button"
        disabled={busy}
        onClick={() => choose(sideName)}
        className="mt-3 min-h-11 w-full rounded-xl bg-primary px-2 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50"
      >
        {identical && sideName === "b" ? t("duplicate.removeDuplicate") : sideName === "a" ? t("duplicate.keepThis") : t("duplicate.keepOther")}
      </button>
    </div>
  );

  return (
    <section className="my-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 shadow-sm" aria-label={t("duplicate.title")} dir={lang === "ar" ? "rtl" : "ltr"}>
      <div className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <h2 className="flex-1 text-sm font-bold text-heading">{t("duplicate.title")}</h2>
        <button type="button" onClick={onCancel} className="flex h-8 w-8 items-center justify-center text-slate-400" aria-label={t("duplicate.cancel")}>
          <X className="h-4 w-4" />
        </button>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-amber-900">{note}</p>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">{side(draft.a, "a")}{side(draft.b, "b")}</div>
      {!editing ? (
        <button type="button" disabled={busy} onClick={() => setEditing(true)} className="mt-3 min-h-11 w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-sm font-semibold text-amber-800">
          {t("duplicate.addTime")}
        </button>
      ) : (
        <button type="button" disabled={busy || conflict} onClick={() => onKeepBoth(draft)} className="mt-3 min-h-11 w-full rounded-xl bg-emerald-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-40">
          {t("duplicate.keepBoth")}
        </button>
      )}
      {confirmSide && !identical && (
        <div className="mt-3 rounded-xl border border-rose-200 bg-white p-3">
          <p className="text-xs leading-relaxed text-slate-600">{t("duplicate.confirmation")}</p>
          <button type="button" disabled={busy} onClick={() => onKeep(confirmSide, draft)} className="mt-2 min-h-11 w-full rounded-xl bg-destructive px-3 py-2 text-sm font-semibold text-destructive-foreground">
            {t("duplicate.confirmKeep")}
          </button>
        </div>
      )}
      <button type="button" disabled={busy} onClick={onCancel} className="mt-3 min-h-11 w-full rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700">
        {t("duplicate.cancel")}
      </button>
    </section>
  );
}
