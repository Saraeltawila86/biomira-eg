import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { fill, useNumberFormat } from "./insightFormat";
import { groupByCategory } from "@/lib/catalogue";
import { CategoryHeader, GroupHeader, SubcategoryHeader } from "../GroupHeaders";

const DIRECTIONS = {
  up: { Icon: TrendingUp, color: "text-rose-500", key: "insights.trendUp" },
  down: { Icon: TrendingDown, color: "text-emerald-500", key: "insights.trendDown" },
  stable: { Icon: Minus, color: "text-slate-400", key: "insights.trendSame" }
};

export default function InsightTrends({ trends = [], groupOfMarker = () => ({}) }) {
  const { t, formatDate, lang } = useI18n();
  const fmt = useNumberFormat();
  if (!trends.length) return null;

  const date = (value) => formatDate(value, { day: "numeric", month: "short", year: "numeric" });

  return (
    <div className="bg-white rounded-2xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <span className="w-8 h-8 rounded-lg bg-purple-50 flex items-center justify-center">
          <TrendingUp className="w-4 h-4 text-purple-500" />
        </span>
        <h2 className="font-bold text-slate-900 text-sm">{t("insights.trends")}</h2>
      </div>

      <div className="space-y-4">
        {groupByCategory(trends, (tr) => (tr.category ? { category: tr.category, subcategory: tr.subcategory, group: tr.groupKey || null } : groupOfMarker(tr.markerId, tr.marker))).map((g) => (
        <section key={g.category}>
        <CategoryHeader category={g.category} className="mb-2" />
        {g.subcategories.map((sub) => (
        <div key={sub.key || "none"} className="space-y-2.5 mb-2.5">
        <SubcategoryHeader category={g.category} subcategory={sub.key} />
        {sub.groups.map((gr) => (
        <div key={gr.key || "none"} className="space-y-2.5">
        {gr.key && <GroupHeader category={g.category} subcategory={sub.key} group={gr.key} className="mb-1" />}
        {gr.items.map((trend) => {
          const direction = DIRECTIONS[trend.direction] || DIRECTIONS.stable;
          const Icon = direction.Icon;
          return (
            <div key={trend.markerId} className="rounded-xl border border-slate-100 p-3">
              <div className="flex items-center gap-2">
                <Icon className={`w-4 h-4 shrink-0 ${direction.color}`} />
                <p className="text-sm font-semibold text-slate-900">
                {lang === "ar" ? trend.markerAr || trend.marker : trend.marker}
                {(trend.markerForm === "absolute" || trend.markerForm === "percent") && (
                  <span className="ms-1.5 text-[10px] font-semibold text-slate-400">
                    {trend.markerForm === "absolute" ? t("scan.formAbsolute") : t("scan.formPercent")}
                  </span>
                )}
              </p>
              </div>
              <p dir="auto" className="text-xs text-slate-500 mt-1 leading-relaxed">
                {fill(t(direction.key), {
                  a: `${fmt(trend.previous.value)} ${trend.unit || ""}`.trim(),
                  d1: date(trend.previous.date),
                  b: `${fmt(trend.latest.value)} ${trend.unit || ""}`.trim(),
                  d2: date(trend.latest.date)
                })}
              </p>
            </div>
          );
        })}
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