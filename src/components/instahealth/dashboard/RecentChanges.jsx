import { useNavigate } from "@/lib/router";
import MiniSparkline from "@/components/instahealth/MiniSparkline";
import { useI18n } from "@/lib/i18n";
import CategoryBadge from "@/components/instahealth/CategoryBadge";
import ResultMeta from "@/components/ResultMeta";

const STATUS_COLORS = {
  OPTIMAL: "#059669",
  SLIGHTLY_OUTSIDE: "#EAB308",
  NEEDS_ATTENTION: "#EF4444",
  NOT_TESTED: "#94A3B8"
};

export default function RecentChanges({ items }) {
  const navigate = useNavigate();
  const { t } = useI18n();
  if (!items.length) return null;

  return (
    <div>
      <h2 className="text-sm font-semibold text-slate-900 mb-2 px-1">{t("dash.recentChanges")}</h2>
      <div className="flex gap-2.5 overflow-x-auto pb-2 -mx-4 px-4" style={{ scrollbarWidth: "none" }}>
        {items.map(({ marker, result, sparkValues, trend, status: itemStatus }) => {
          const status = itemStatus || result?.status || "NOT_TESTED";
          return (
            <button
              key={result?.id || marker.id}
              onClick={() => navigate(`/marker/${encodeURIComponent(marker.id)}`)}
              className="shrink-0 w-[140px] bg-white rounded-2xl border border-slate-200 p-3 text-start hover:bg-slate-50 transition"
            >
              <p className="text-xs font-semibold text-slate-900 truncate" dir="auto">{marker.name}</p>
              <CategoryBadge category={marker.category} subcategory={marker.subcategory} className="mt-0.5 max-w-full" />
              <div className="flex items-baseline gap-1 mt-1">
                <span className="text-lg font-bold text-slate-900">{result?.value ?? "—"}</span>
                {result?.unit && <span className="text-[10px] text-slate-400">{result.unit}</span>}
              </div>
              <ResultMeta result={result} className="mt-1 text-[9px] text-slate-400" />
              <div className="flex items-center gap-1 mt-1">
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: STATUS_COLORS[status] }} />
                <span className="text-[10px] text-slate-500">{trend}</span>
              </div>
              {sparkValues?.length >= 2 && (
                <div className="mt-2">
                  <MiniSparkline values={sparkValues} color={STATUS_COLORS[status]} w={116} h={28} showFill={false} />
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}