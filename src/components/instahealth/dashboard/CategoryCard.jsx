import { useI18n } from "@/lib/i18n";
import { categoryLabel } from "@/lib/catalogue";
import { fillText } from "@/lib/i18nCatalogue";
import { categoryTone } from "../catalogueStyle";

const STATUS_COLORS = {
  OPTIMAL: "#059669",
  SLIGHTLY_OUTSIDE: "#EAB308",
  NEEDS_ATTENTION: "#EF4444",
  NOT_TESTED: "#94A3B8"
};

const STATUS_KEYS = ["OPTIMAL", "SLIGHTLY_OUTSIDE", "NEEDS_ATTENTION", "NOT_TESTED"];

export default function CategoryCard({ category, markers, tested, total: catalogueTotal, outOfRange, onClick }) {
  const { t, lang } = useI18n();
  const tone = categoryTone(category);
  const counts = { OPTIMAL: 0, SLIGHTLY_OUTSIDE: 0, NEEDS_ATTENTION: 0, NOT_TESTED: 0 };
  for (const m of markers) counts[m.status] = (counts[m.status] || 0) + 1;
  const total = catalogueTotal ?? markers.length;
  const testedCount = tested ?? total - (counts.NOT_TESTED || 0);
  const outCount = outOfRange ?? (counts.SLIGHTLY_OUTSIDE || 0) + (counts.NEEDS_ATTENTION || 0);

  const r = 26;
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

  return (
    <button
      onClick={onClick}
      className="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm text-left hover:bg-slate-50 transition cursor-pointer active:scale-[0.98] w-full"
    >
      <h3 className={`text-xs font-semibold mb-2 text-center ${tone.text}`}>{categoryLabel(category, lang)}</h3>
      <div className="flex justify-center mb-2.5">
        <div className="relative w-[60px] h-[60px]">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 60 60">
            <circle cx="30" cy="30" r={r} fill="none" stroke="#f1f5f9" strokeWidth="7" />
            {total > 0 && segments.map(s => s.len > 0 && (
              <circle
                key={s.key}
                cx="30" cy="30" r={r}
                fill="none"
                stroke={s.color}
                strokeWidth="7"
                strokeDasharray={`${s.len} ${C - s.len}`}
                strokeDashoffset={-s.offset}
                strokeLinecap="round"
              />
            ))}
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-[11px] font-bold text-slate-900 leading-none">{testedCount}/{total}</span>
          </div>
        </div>
      </div>
      <p className="text-[9px] text-center text-slate-500 mb-1">{fillText(t("catalogue.testedOf"), { tested: testedCount, total })}</p>
      <p className={`text-[9px] text-center font-semibold mb-2 ${outCount ? "text-rose-600" : "text-emerald-600"}`}>{fillText(t("catalogue.outOfRange"), { n: outCount })}</p>
      <div className="space-y-1">
        {STATUS_KEYS.map(key => (
          <div key={key} className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: STATUS_COLORS[key] }} />
            <span className="text-[9px] text-slate-500 flex-1 truncate">{t(`status.${key}`)}</span>
            <span className="text-[9px] font-medium text-slate-700">{counts[key] || 0}</span>
          </div>
        ))}
      </div>
    </button>
  );
}