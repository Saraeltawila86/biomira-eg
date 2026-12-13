import { useState } from "react";
import { useNavigate } from "@/lib/router";
import { Calendar, ChevronRight } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { fillText } from "@/lib/i18nCatalogue";
import { referenceDisplay } from "@/lib/referenceRange";
import CategoryBadge from "../CategoryBadge";
import { useRetestFormat } from "@/lib/retestFormat";
import ScheduleStatusChip from "@/components/instahealth/ScheduleStatusChip";

const PILL_STYLES = {
  OPTIMAL: "bg-emerald-50 text-emerald-600",
  SLIGHTLY_OUTSIDE: "bg-amber-50 text-amber-600",
  NEEDS_ATTENTION: "bg-rose-50 text-rose-600",
  NOT_TESTED: "bg-slate-100 text-slate-500"
};

// The retest chip uses the neutral schedule colours (Upcoming / Missed): green /
// amber / red are reserved for the result status, so it never reads as a diagnosis.

export default function PriorityFocus({ markers, onPlanRetest, chipFor }) {
  const navigate = useNavigate();
  const { t } = useI18n();
  const { shortRange } = useRetestFormat();
  const [expanded, setExpanded] = useState(false);
  const visibleMarkers = expanded ? markers : markers.slice(0, 3);
  if (!markers.length) return null;

  const chipLabel = (chip) => {
    if (chip.state === "planned") return fillText(t("retest.chipRetest"), { range: shortRange(chip.start, chip.end) });
    if (chip.state === "due") return t("retest.chipDue");
    if (chip.state === "overdue") return t("retest.chipOverdue");
    return "";
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2 px-1">
        <h2 className="text-sm font-semibold text-slate-900">{t("dash.priorityFocus")}</h2>
        {onPlanRetest && (
          <button
            onClick={onPlanRetest}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Calendar className="w-3.5 h-3.5 text-slate-500" />
            {t("dash.planRetest")}
          </button>
        )}
      </div>
      <div className="space-y-2">
        {visibleMarkers.map(({ marker, result, status: computed }) => {
          const status = computed || result?.status || "NOT_TESTED";
          const refRange = referenceDisplay(result, marker);
          const chip = chipFor?.(marker);
          const label = chip ? chipLabel(chip) : "";
          return (
            <div key={marker.id} className="flex items-center gap-2 bg-white rounded-2xl border border-slate-200 p-3">
              <button
                onClick={() => navigate(`/marker/${marker.id}`)}
                className="flex-1 min-w-0 flex items-center gap-3 text-left hover:opacity-90 transition"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-semibold text-heading text-sm truncate">{marker.name}</span>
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
              </button>
              {label && (
                <button
                  onClick={() => navigate(`/calendar?event=${chip.event.id}`)}
                  className="shrink-0"
                  title={label}
                >
                  <ScheduleStatusChip info={{ status: chip.state === "overdue" ? "MISSED" : "UPCOMING" }} label={label} className="text-[10px]" />
                </button>
              )}
              <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
            </div>
          );
        })}
      </div>
      {markers.length > 3 && (
        <button
          type="button"
          onClick={() => setExpanded(value => !value)}
          className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          aria-expanded={expanded}
        >
          {expanded ? t("dash.showLess") : fillText(t("dash.showAll"), { n: markers.length })}
        </button>
      )}
    </div>
  );
}
