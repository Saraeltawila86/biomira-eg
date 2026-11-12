import { useNavigate } from "@/lib/router";
import { ChevronRight } from "lucide-react";
import MarkerIcon from "./MarkerIcon";
import StatusBadge from "./StatusBadge";
import MiniSparkline from "./MiniSparkline";
import { STATUS_DOT } from "@/lib/healthUtils";
import { referenceDisplay } from "@/lib/referenceRange";
import { useI18n } from "@/lib/i18n";
import CategoryBadge from "./CategoryBadge";

const SPARK_COLORS = {
  OPTIMAL: "#10b981",
  SLIGHTLY_OUTSIDE: "#f59e0b",
  NEEDS_ATTENTION: "#ef4444",
  NOT_TESTED: "#3b82f6"
};

export default function MarkerCard({ marker, latestResult, history, status: computedStatus, neutral = false, neutralIcon = false }) {
  const navigate = useNavigate();
  const { t } = useI18n();
  const status = computedStatus || latestResult?.status || "NOT_TESTED";
  const sparkValues = (history || []).map(r => r.value);

  return (
    <button
      onClick={() => navigate(`/marker/${encodeURIComponent(marker.id)}`)}
      className="w-full flex items-center gap-3 bg-white rounded-2xl p-3.5 text-left hover:bg-slate-50 transition"
    >
      <MarkerIcon marker={marker} neutral={neutralIcon} />
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-slate-900 text-sm truncate">{marker.name}</p>
        <CategoryBadge category={marker.category} subcategory={marker.subcategory} neutral={neutral} className="mt-0.5" />
        {latestResult ? (
          <div className="flex items-center gap-1.5 mt-1">
            <span className="text-xs text-slate-500">{latestResult.value} {latestResult.unit}</span>
            <span className="text-slate-300">·</span>
            <span className="text-xs text-slate-400">{referenceDisplay(latestResult, marker)} {latestResult.unit || marker.unit}</span>
          </div>
        ) : (
          <p className="text-xs text-slate-400 mt-1">{t("detail.noResults")}</p>
        )}
      </div>
      <div className="flex flex-col items-end gap-1.5">
        {sparkValues.length >= 2 && <MiniSparkline values={sparkValues} color={SPARK_COLORS[status]} />}
        <StatusBadge status={status} />
        <ChevronRight className="w-4 h-4 text-slate-300 rtl:rotate-180" />
      </div>
    </button>
  );
}