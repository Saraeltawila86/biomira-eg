import { Stethoscope } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { fill, statusClassName, statusLabel, useNumberFormat } from "./insightFormat";
import { formatLimits } from "@/lib/referenceRange";
import { groupByCategory } from "@/lib/catalogue";
import { CategoryHeader, GroupHeader, SubcategoryHeader } from "../GroupHeaders";

/** Key findings grouped Category > Sub-category > group (older payloads are placed via the catalogue). */
export default function InsightFindings({ findings = [], groupOfMarker = () => ({}) }) {
  const { t, formatDate, lang } = useI18n();
  const fmt = useNumberFormat();
  if (!findings.length) return null;

  return (
    <div className="bg-white rounded-2xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <span className="w-8 h-8 rounded-lg bg-rose-50 flex items-center justify-center">
          <Stethoscope className="w-4 h-4 text-rose-500" />
        </span>
        <h2 className="font-bold text-slate-900 text-sm">{t("insights.keyFindings")}</h2>
      </div>

      <div className="space-y-4">
        {groupByCategory(findings, (f) => (f.category ? { category: f.category, subcategory: f.subcategory, group: f.groupKey || null } : groupOfMarker(f.markerId, f.marker))).map((g) => (
        <section key={g.category}>
        <CategoryHeader category={g.category} className="mb-2" />
        {g.subcategories.map((sub) => (
        <div key={sub.key || "none"} className="space-y-2.5 mb-2.5">
        <SubcategoryHeader category={g.category} subcategory={sub.key} />
        {sub.groups.map((gr) => (
        <div key={gr.key || "none"} className="space-y-2.5">
        {gr.key && <GroupHeader category={g.category} subcategory={sub.key} group={gr.key} className="mb-1" />}
        {gr.items.map((finding) => (
          <div key={`${finding.markerId}-${finding.testDate}`} className="rounded-xl border border-slate-100 p-3">
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm font-semibold text-slate-900">
                {lang === "ar" ? finding.markerAr || finding.marker : finding.marker}
                {(finding.markerForm === "absolute" || finding.markerForm === "percent") && (
                  <span className="ms-1.5 text-[10px] font-semibold text-slate-400">
                    {finding.markerForm === "absolute" ? t("scan.formAbsolute") : t("scan.formPercent")}
                  </span>
                )}
              </p>
              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${statusClassName(finding.status)}`}>
                {statusLabel(t, finding.status)}
              </span>
            </div>
            <p className="text-sm text-slate-700 mt-1" dir="auto">
              <bdi dir="ltr"><span className="font-semibold">{fmt(finding.value)}</span> {finding.unit}</bdi>
            </p>
            {(finding.lowerLimit != null || finding.upperLimit != null) && (
              <p className="text-xs text-slate-400 mt-0.5" dir="auto">
                {t("insights.reference")}: {formatLimits(finding.lowerLimit, finding.upperLimit)} {finding.unit}
              </p>
            )}
            {finding.referenceLabel && (
              <p className="text-xs text-slate-500 mt-0.5" dir="auto">
                {finding.referenceLabel}
              </p>
            )}
            {typeof finding.distancePercent === "number" && (
              <p className="text-xs text-rose-500 mt-0.5">
                {fill(t("insights.outsideBy"), { pct: fmt(finding.distancePercent) })}
              </p>
            )}
            {finding.testDate && (
              <p className="text-[11px] text-slate-300 mt-0.5">
                {formatDate(finding.testDate, { day: "numeric", month: "short", year: "numeric" })}
              </p>
            )}
            {Array.isArray(finding.supporting) && finding.supporting.length > 0 && (
              <p className="text-[11px] text-slate-400 mt-1" dir="auto">
                {finding.supporting
                  .map((s) => `${s.form === "absolute" ? t("scan.formAbsolute") : t("scan.formPercent")}: ${s.value} ${s.unit || ""}`.trim())
                  .join(" · ")}
              </p>
            )}
          </div>
        ))}
        </div>
        ))}
        </div>
        ))}
        </section>
        ))}
      </div>
    </div>
  );
}