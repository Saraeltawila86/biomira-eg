import { useNavigate } from "@/lib/router";
import { ChevronRight } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { referenceDisplay } from "@/lib/referenceRange";
import CategoryBadge from "../CategoryBadge";

const PILL_STYLES = {
  OPTIMAL: "bg-emerald-50 text-emerald-600",
  SLIGHTLY_OUTSIDE: "bg-amber-50 text-amber-600",
  NEEDS_ATTENTION: "bg-rose-50 text-rose-600",
  NOT_TESTED: "bg-slate-100 text-slate-500"
};

export default function PriorityFocus({ markers }) {
  const navigate = useNavigate();
  const { t } = useI18n();
  if (!markers.length) return null;

  return (
    <div>
      <h2 className="text-sm font-semibold text-slate-900 mb-2 px-1">{t("dash.priorityFocus")}</h2>
      <div className="space-y-2">
        {markers.map(({ marker, result, status: computed }) => {
          const status = computed || result?.status || "NOT_TESTED";
          const refRange = referenceDisplay(result, marker);
          return (
            <button
              key={marker.id}
              onClick={() => navigate(`/marker/${marker.id}`)}
              className="w-full flex items-center gap-3 bg-white rounded-2xl border border-slate-200 p-3 text-left hover:bg-slate-50 transition"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-semibold text-slate-900 text-sm truncate">{marker.name}</span>
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-medium shrink-0 ${PILL_STYLES[status]}`}>
                    {t(`status.${status}`)}
                  </span>
                </div>
                <CategoryBadge category={marker.category} subcategory={marker.subcategory} className="mb-1" />
                {result && (
                  <div className="flex items-center gap-2 text-[11px] text-slate-500">
                    <span className="font-medium text-slate-700">{result.value} {result.unit}</span>
                    <span className="text-slate-300">·</span>
                    <span className="truncate">Ref: {refRange} {result.unit || marker.unit}</span>
                  </div>
                )}
              </div>
              <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
            </button>
          );
        })}
      </div>
    </div>
  );
}