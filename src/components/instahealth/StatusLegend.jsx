import { useI18n } from "@/lib/i18n";

const ROWS = [
  { key: "legend.normal", dot: "bg-emerald-500" },
  { key: "legend.slightly", dot: "bg-amber-500" },
  { key: "legend.attention", dot: "bg-rose-500" }
];

export default function StatusLegend() {
  const { t } = useI18n();
  return (
    <div className="bg-white rounded-2xl p-3.5 shadow-sm">
      <p className="text-[11px] font-semibold text-slate-900 mb-2">{t("legend.title")}</p>
      <div className="space-y-1.5">
        {ROWS.map((row) => (
          <div key={row.key} className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${row.dot} shrink-0`} />
            <span className="text-[11px] text-slate-500">{t(row.key)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}