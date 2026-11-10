import { Activity } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { fill, useNumberFormat } from "./insightFormat";

export default function InsightOverview({ stats, overview }) {
  const { t } = useI18n();
  const fmt = useNumberFormat();
  const chips = [
    { label: "insights.statusOptimal", value: stats.optimal, color: "text-emerald-600", bg: "bg-emerald-50" },
    { label: "insights.statusSlightly", value: stats.slightlyOutside, color: "text-amber-600", bg: "bg-amber-50" },
    { label: "insights.statusAttention", value: stats.attention, color: "text-rose-600", bg: "bg-rose-50" }
  ];

  return (
    <div className="bg-white rounded-2xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <span className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
          <Activity className="w-4 h-4 text-primary" />
        </span>
        <h2 className="font-bold text-slate-900 text-sm">{t("insights.overview")}</h2>
      </div>

      <p className="text-sm font-semibold text-slate-800">
        {fill(t("insights.testedOf"), { tested: fmt(stats.tested), total: fmt(stats.total) })}
      </p>

      <div className="grid grid-cols-3 gap-2 mt-3">
        {chips.map((chip) => (
          <div key={chip.label} className={`rounded-xl ${chip.bg} px-2 py-2 text-center`}>
            <p className={`text-lg font-bold ${chip.color}`}>{fmt(chip.value)}</p>
            <p className="text-[10px] text-slate-500 leading-tight mt-0.5">{t(chip.label)}</p>
          </div>
        ))}
      </div>

      {overview && (
        <p dir="auto" className="text-sm text-slate-600 leading-relaxed mt-3">
          {overview}
        </p>
      )}
    </div>
  );
}