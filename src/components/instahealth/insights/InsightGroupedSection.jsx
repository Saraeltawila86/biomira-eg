import { useState } from "react";
import { groupByCategory } from "@/lib/catalogue";
import { useI18n } from "@/lib/i18n";
import { CategoryHeader, GroupHeader, SubcategoryHeader } from "../GroupHeaders";

/** An insight card whose entries are organised by category (and group when known). items: [{ category, text }] */
export default function InsightGroupedSection({ icon: Icon, title, items = [], tone = "text-primary", bg = "bg-primary/10" }) {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(false);
  if (!items.length) return null;
  const groups = groupByCategory(items, (item) => ({ category: item.category, subcategory: item.subcategory, group: item.group }));
  return (
    <div className="bg-white rounded-2xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <span className={`w-8 h-8 rounded-lg ${bg} flex items-center justify-center`}>
          {Icon && <Icon className={`w-4 h-4 ${tone}`} />}
        </span>
        <h2 className="font-bold text-slate-900 text-sm">{title}</h2>
      </div>
      <div className={`space-y-3 ${!expanded && items.length > 3 ? "max-h-64 overflow-hidden" : ""}`}>
        {groups.map((g) => (
          <section key={g.category}>
            <CategoryHeader category={g.category} className="mb-1.5" />
            <div className="space-y-2">
              {g.subcategories.map((s) => (
                <div key={s.key || "none"} className="space-y-1.5">
                  {s.key && <SubcategoryHeader category={g.category} subcategory={s.key} className="mb-1" />}
                  {s.groups.map((gr) => (
                    <div key={gr.key || "none"} className="space-y-1.5">
                      {gr.key && <GroupHeader category={g.category} subcategory={s.key} group={gr.key} className="mb-1" />}
                      <ul className="space-y-2">
                        {gr.items.map((item, index) => (
                          <li key={index} className="text-sm text-slate-600 flex items-start gap-2">
                            <span className="text-slate-300 mt-0.5">•</span>
                            <span dir="auto">{item.text}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
      {items.length > 3 && (
        <button type="button" onClick={() => setExpanded((value) => !value)} className="mt-3 min-h-8 text-xs font-medium text-primary">
          {expanded ? t("insights.showLess") : t("insights.showMore")}
        </button>
      )}
    </div>
  );
}
