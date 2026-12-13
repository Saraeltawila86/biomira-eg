import { AlertTriangle, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { fillText } from "@/lib/i18nCatalogue";
import { sameIdenticalReportResult } from "@/lib/duplicates";

function sourceOf(result, t) {
  if (result?.attachment_url) return `${t("duplicate.report")}: ${String(result.attachment_url).split("/").pop()}`;
  const source = result?.source || "MANUAL";
  return `${t("duplicate.source")}: ${t(`duplicate.source.${source}`)}`;
}

export default function DuplicateResolutionDialog({ pair, markerName, busy = false, onKeep, onCancel }) {
  const { t, formatDate, lang } = useI18n();
  if (!pair) return null;
  const date = pair.a?.test_date || pair.date || "";
  const name = markerName || pair.a?.matched_marker_name || pair.a?.marker_name || "";
  const identical = sameIdenticalReportResult(pair.a, pair.b);
  const note = fillText(t("duplicate.note"), {
    marker: name,
    date: formatDate(date, { day: "numeric", month: "short", year: "numeric" }),
  });

  const side = (result, sideName) => (
    <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <p className="text-xs font-semibold text-slate-500">{sideName === "a" ? t("duplicate.first") : t("duplicate.other")}</p>
      <p className="mt-1 text-lg font-bold text-heading" dir="ltr">{result?.value} {result?.unit}</p>
      <p className="mt-1 break-words text-[11px] leading-relaxed text-slate-500" dir="auto">{sourceOf(result, t)}</p>
      <p className="mt-2 text-[11px] leading-relaxed text-amber-800">{note}</p>
      <button
        type="button"
        disabled={busy}
        onClick={() => onKeep(sideName)}
        className="mt-3 min-h-11 w-full rounded-xl bg-primary px-2 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50"
      >
        {identical && sideName === "b" ? t("duplicate.removeDuplicate") : sideName === "a" ? t("duplicate.keepThis") : t("duplicate.keepOther")}
      </button>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="duplicate-title" dir={lang === "ar" ? "rtl" : "ltr"}>
      <button type="button" aria-label={t("duplicate.cancel")} className="absolute inset-0 bg-foreground/40" onClick={onCancel} />
      <div className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-5 shadow-xl">
        <button type="button" onClick={onCancel} className="absolute end-3 top-3 flex h-11 w-11 items-center justify-center text-slate-400" aria-label={t("duplicate.cancel")}>
          <X className="h-4 w-4" />
        </button>
        <AlertTriangle className="h-7 w-7 text-amber-500" />
        <h2 id="duplicate-title" className="mt-3 pe-8 text-lg font-bold text-heading">{t("duplicate.title")}</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">{note}</p>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">{t("duplicate.confirmation")}</p>
        <div className="mt-4 grid grid-cols-2 gap-3">{side(pair.a, "a")}{side(pair.b, "b")}</div>
        <button type="button" disabled={busy} onClick={onCancel} className="mt-4 min-h-11 w-full rounded-xl border border-slate-200 text-sm font-semibold text-slate-700">
          {t("duplicate.cancel")}
        </button>
      </div>
    </div>
  );
}
