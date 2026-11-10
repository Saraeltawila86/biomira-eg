import { useState } from "react";
import { useI18n } from "@/lib/i18n";

/** One insight card. Long lists collapse to three entries. */
export default function InsightSection({ icon: Icon, title, items = [], tone = "text-primary", bg = "bg-primary/10" }) {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(false);

  if (!items.length) return null;
  const visible = expanded ? items : items.slice(0, 3);

  return (
    <div className="bg-white rounded-2xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <span className={`w-8 h-8 rounded-lg ${bg} flex items-center justify-center`}>
          {Icon && <Icon className={`w-4 h-4 ${tone}`} />}
        </span>
        <h2 className="font-bold text-slate-900 text-sm">{title}</h2>
      </div>

      <ul className="space-y-2">
        {visible.map((item, index) => (
          <li key={index} className="text-sm text-slate-600 flex items-start gap-2">
            <span className="text-slate-300 mt-0.5">•</span>
            <span dir="auto">{item}</span>
          </li>
        ))}
      </ul>

      {items.length > 3 && (
        <button onClick={() => setExpanded(!expanded)} className="mt-2 text-xs font-medium text-primary">
          {expanded ? t("insights.showLess") : t("insights.showMore")}
        </button>
      )}
    </div>
  );
}