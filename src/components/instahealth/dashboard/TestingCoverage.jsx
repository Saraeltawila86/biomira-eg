import { useI18n } from "@/lib/i18n";

export default function TestingCoverage({ categories }) {
  const { t } = useI18n();
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex-1">
      <h3 className="text-sm font-semibold text-slate-900 mb-3">{t("dash.testingCoverage")}</h3>
      <div className="space-y-2.5">
        {categories.map(cat => (
          <div key={cat.name}>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] text-slate-500">{t(`cat.${cat.name}`)}</span>
              <span className="text-[11px] font-medium text-slate-700">{cat.pct}%</span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full rounded-full bg-indigo-500 transition-all" style={{ width: `${cat.pct}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}