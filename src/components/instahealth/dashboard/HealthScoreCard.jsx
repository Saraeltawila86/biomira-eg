import { useI18n } from "@/lib/i18n";
import { buildPieSlices } from "@/lib/pie3d";
import Pie3DChart from "./Pie3DChart";

const STATUS_KEYS = ["OPTIMAL", "SLIGHTLY_OUTSIDE", "NEEDS_ATTENTION", "NOT_TESTED"];
const STATUS_COLOR_TOKENS = {
  OPTIMAL: "var(--chart-status-optimal)",
  SLIGHTLY_OUTSIDE: "var(--chart-status-slightly-outside)",
  NEEDS_ATTENTION: "var(--chart-status-needs-attention)",
  NOT_TESTED: "var(--chart-status-not-tested)",
};

export default function HealthScoreCard({ counts, total, onStatusClick }) {
  const { t } = useI18n();
  const entries = STATUS_KEYS.map(key => ({
    key,
    label: t(`status.${key}`),
    value: counts?.[key] || 0,
    color: STATUS_COLOR_TOKENS[key],
  }));
  const slices = buildPieSlices(entries);
  const sliceByKey = Object.fromEntries(slices.map(slice => [slice.key, slice]));

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
      <div className="mb-1 flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-slate-900">{t("dash.healthScore")}</h2>
        <span className="text-xs text-slate-400">{total} {t("dash.markersShort")}</span>
      </div>
      <div className="flex flex-col gap-2">
        <div className="w-full min-w-0">
          <Pie3DChart
            data={entries}
            onSelect={onStatusClick}
            emptyLabel={t("dash.noChartData")}
            loadingLabel={t("dash.loadingChart")}
            countLabel={t("dash.markersShort")}
            ariaLabel={t("dash.healthScore")}
          />
        </div>
        <div className="w-full shrink-0 grid grid-cols-2 gap-x-3">
          {STATUS_KEYS.map(key => {
            const slice = sliceByKey[key];
            return (
              <button
                key={key}
                onClick={() => onStatusClick?.(key)}
                className="w-full flex items-center gap-2 hover:bg-slate-50 rounded-lg px-1 py-1 -mx-1 transition cursor-pointer"
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ background: slice?.color || "var(--muted)" }}
                />
                <span className="text-xs text-slate-500 flex-1 text-left">{t(`status.${key}`)}</span>
                <span className="text-xs font-semibold text-slate-900">{counts?.[key] || 0}</span>
                <span className="text-xs text-slate-400 w-8 text-right">{slice?.percentage || 0}%</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
