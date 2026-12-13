import { useNavigate } from "@/lib/router";
import { ChevronRight } from "lucide-react";
import MarkerIcon from "./MarkerIcon";
import StatusBadge from "./StatusBadge";
import MiniSparkline from "./MiniSparkline";
import { STATUS_DOT } from "@/lib/healthUtils";
import { referenceDisplay } from "@/lib/referenceRange";
import { useI18n } from "@/lib/i18n";
import CategoryBadge from "./CategoryBadge";
import ResultMeta from "@/components/ResultMeta";

const SPARK_COLORS = {
  OPTIMAL: "#10b981",
  SLIGHTLY_OUTSIDE: "#f59e0b",
  NEEDS_ATTENTION: "#ef4444",
  NOT_TESTED: "#3b82f6"
};

const DOT_COLOR = {
  OPTIMAL: "#10b981",
  SLIGHTLY_OUTSIDE: "#f59e0b",
  NEEDS_ATTENTION: "#ef4444",
  NOT_TESTED: "#cbd5e1"
};

/**
 * One marker row. A plain marker shows its latest value; a marker family (one
 * cell type with an absolute count and a percentage) shows both forms in the
 * same row — absolute first — each with its own unit and status colour.
 */
export default function MarkerCard({
  marker,
  latestResult,
  history,
  status: computedStatus,
  neutral = false,
  neutralIcon = false,
  family = null
}) {
  const navigate = useNavigate();
  const { t } = useI18n();
  const status = computedStatus || latestResult?.status || "NOT_TESTED";
  const sparkValues = (history || []).map(r => r.value);
  const members = family?.members || [];
  const tested = members.some(m => m.result);

  return (
    <button
      onClick={() => navigate(`/marker/${encodeURIComponent(marker.id)}`)}
      className="w-full flex items-center gap-3 bg-white rounded-2xl p-3.5 text-left hover:bg-slate-50 transition"
    >
      <MarkerIcon marker={marker} neutral={neutralIcon} />
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-heading text-sm truncate" dir="auto">{family?.label || marker.name}</p>
        <CategoryBadge category={marker.category} subcategory={marker.subcategory} neutral={neutral} className="mt-0.5" />
        {family ? (
          tested ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
              {members.map((m) => (
                <span key={m.marker.id} className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ background: DOT_COLOR[m.status] || DOT_COLOR.NOT_TESTED }}
                  />
                  <span className="text-xs text-slate-500 truncate" dir="auto">
                    <span className="text-slate-400">{m.form === "percent" ? t("catalogue.percent") : t("catalogue.absolute")}</span>
                    {" "}
                    {m.result ? `${m.result.value} ${m.result.unit || m.marker.unit}` : "—"}
                  </span>
                  {m.result && m.role === "supporting" && (
                    <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold text-slate-500">
                      {t("catalogue.supporting")}
                    </span>
                  )}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400 mt-1">{t("detail.noResults")}</p>
          )
        ) : latestResult ? (
          <div className="flex items-center gap-1.5 mt-1">
            <span className="text-xs text-slate-500">{latestResult.value} {latestResult.unit}</span>
            <span className="text-slate-300">·</span>
            <span className="text-xs text-slate-400">{referenceDisplay(latestResult, marker)} {latestResult.unit || marker.unit}</span>
          </div>
        ) : (
          <p className="text-xs text-slate-400 mt-1">{t("detail.noResults")}</p>
        )}
        {latestResult && <ResultMeta result={latestResult} className="mt-1 text-[10px] text-slate-400" />}
      </div>
      <div className="flex flex-col items-end gap-1.5">
        {sparkValues.length >= 2 && <MiniSparkline values={sparkValues} color={SPARK_COLORS[status]} />}
        <StatusBadge status={status} />
        <ChevronRight className="w-4 h-4 text-slate-300 rtl:rotate-180" />
      </div>
    </button>
  );
}
