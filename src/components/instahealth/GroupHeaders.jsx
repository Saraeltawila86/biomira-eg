import { ChevronDown } from "lucide-react";
import { categoryLabel, subcategoryLabel } from "@/lib/catalogue";
import { useI18n } from "@/lib/i18n";
import { categoryIcon, categoryTone } from "./catalogueStyle";

/** Category heading (optionally collapsible) with an optional "x / total" note. */
export function CategoryHeader({ category, note, open, onToggle, className = "" }) {
  const { lang } = useI18n();
  const tone = categoryTone(category);
  const Icon = categoryIcon(category);
  const body = (
    <>
      <span className={`w-7 h-7 rounded-lg ${tone.bg} flex items-center justify-center shrink-0`}>
        <Icon className={`w-4 h-4 ${tone.text}`} />
      </span>
      <span className="flex-1 min-w-0 text-start">
        <span className="block text-sm font-bold text-slate-900 truncate">{categoryLabel(category, lang)}</span>
      </span>
      {note != null && note !== "" && <span className="text-[11px] font-medium text-slate-500 shrink-0">{note}</span>}
      {onToggle && <ChevronDown className={`w-4 h-4 text-slate-400 transition shrink-0 ${open ? "rotate-180" : ""}`} />}
    </>
  );
  if (onToggle) {
    return (
      <button type="button" onClick={onToggle} aria-expanded={!!open} className={`w-full flex items-center gap-2 ${className}`}>
        {body}
      </button>
    );
  }
  return <div className={`flex items-center gap-2 ${className}`}>{body}</div>;
}

export function SubcategoryHeader({ category, subcategory, note, className = "" }) {
  const { lang } = useI18n();
  if (!subcategory) return null;
  return (
    <div className={`flex items-center justify-between gap-2 px-1 ${className}`}>
      <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
        {subcategoryLabel(category, subcategory, lang)}
      </span>
      {note != null && note !== "" && <span className="text-[10px] text-slate-400">{note}</span>}
    </div>
  );
}
