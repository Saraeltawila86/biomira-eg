import { useI18n } from "@/lib/i18n";

const STATUS_COLORS = {
  OPTIMAL: "#059669",
  SLIGHTLY_OUTSIDE: "#EAB308",
  NEEDS_ATTENTION: "#EF4444",
  NOT_TESTED: "#94A3B8"
};

const STATUS_KEYS = ["OPTIMAL", "SLIGHTLY_OUTSIDE", "NEEDS_ATTENTION", "NOT_TESTED"];

export default function HealthScoreCard({ counts, total, onStatusClick }) {
  const { t } = useI18n();
  const r = 42;
  const C = 2 * Math.PI * r;
  let offset = 0;
  const segments = STATUS_KEYS.map(key => {
    const count = counts[key] || 0;
    const pct = total ? count / total : 0;
    const len = pct * C;
    const seg = { key, color: STATUS_COLORS[key], len, offset };
    offset += len;
    return seg;
  });

  const pct = (n) => total ? Math.round((n / total) * 100) : 0;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
      <div className="mb-3">
        <h2 className="text-sm font-semibold text-slate-900">{t("dash.healthScore")}</h2>
      </div>
      <div className="flex items-center gap-4">
        <div className="relative w-[110px] h-[110px] shrink-0">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r={r} fill="none" stroke="#f1f5f9" strokeWidth="11" />
            {total > 0 && segments.map(s => s.len > 0 && (
              <circle
                key={s.key}
                cx="50" cy="50" r={r}
                fill="none"
                stroke={s.color}
                strokeWidth="11"
                strokeDasharray={`${s.len} ${C - s.len}`}
                strokeDashoffset={-s.offset}
              />
            ))}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-xl font-bold text-slate-900 leading-none">{total}</span>
            <span className="text-[10px] text-slate-400 mt-0.5">{t("dash.markersShort")}</span>
          </div>
        </div>
        <div className="flex-1 space-y-2">
          {STATUS_KEYS.map(key => (
            <button
              key={key}
              onClick={() => onStatusClick?.(key)}
              className="w-full flex items-center gap-2 hover:bg-slate-50 rounded-lg px-1 py-0.5 -mx-1 transition cursor-pointer"
            >
              <span className="w-2 h-2 rounded-full shrink-0" style={{ background: STATUS_COLORS[key] }} />
              <span className="text-xs text-slate-500 flex-1 text-left">{t(`status.${key}`)}</span>
              <span className="text-xs font-semibold text-slate-900">{counts[key] || 0}</span>
              <span className="text-xs text-slate-400 w-8 text-right">{pct(counts[key] || 0)}%</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}