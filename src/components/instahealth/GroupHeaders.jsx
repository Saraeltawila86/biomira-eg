import { ChevronDown } from "lucide-react";
import { categoryLabel, subcategoryLabel, subgroupLabel } from "@/lib/catalogue";
import { useI18n } from "@/lib/i18n";
import { NEUTRAL_HEADING, NEUTRAL_TONE, categoryIcon, categoryTone } from "./catalogueStyle";

/**
 * Smooth expand/collapse wrapper. The content stays mounted so the animation has
 * something to grow, but it is inert (and skipped by screen readers) while closed.
 */
export function Disclosure({ open, children, className = "" }) {
  return (
    <div
      className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
        open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
      } ${className}`}
      inert={!open}
    >
      <div className="overflow-hidden min-h-0">{children}</div>
    </div>
  );
}

/** The "Expand" / "Collapse" affordance: the word plus a chevron that flips. */
function ToggleLabel({ open, compact = false }) {
  const { t } = useI18n();
  return (
    <span
      className={`flex items-center gap-1 shrink-0 font-medium text-gray-500 dark:text-gray-400 ${
        compact ? "text-[10px]" : "text-[11px]"
      }`}
    >
      <span>{open ? t("catalogue.collapse") : t("catalogue.expand")}</span>
      <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
    </span>
  );
}

/**
 * Category heading with an optional "x of y" note.
 * With `onToggle` it is a full-width tap target that expands / collapses the group;
 * `neutral` keeps the heading wording grey instead of the category colour, while the
 * icon stays coloured unless `neutralIcon` is set too.
 */
export function CategoryHeader({ category, note, open, onToggle, neutral = false, neutralIcon = false, className = "" }) {
  const { lang } = useI18n();
  const tone = neutralIcon ? NEUTRAL_TONE : categoryTone(category);
  const Icon = categoryIcon(category);
  const label = categoryLabel(category, lang);
  const heading = neutral ? NEUTRAL_HEADING : "text-slate-900";
  const hasNote = note != null && note !== "";

  if (onToggle) {
    return (
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={!!open}
        className={`w-full flex items-start gap-2.5 min-h-[48px] px-2 py-2.5 rounded-xl text-start transition active:bg-gray-100 dark:active:bg-gray-700/60 ${className}`}
      >
        <span className={`w-7 h-7 rounded-lg ${tone.bg} flex items-center justify-center shrink-0 mt-0.5`}>
          <Icon className={`w-4 h-4 ${tone.text}`} />
        </span>
        <span className="flex-1 min-w-0 text-start">
          <span className={`block text-sm font-bold truncate ${heading}`}>{label}</span>
          {hasNote && (
            <span className="block text-[11px] font-medium text-gray-500 dark:text-gray-400 mt-0.5 truncate">{note}</span>
          )}
        </span>
        <ToggleLabel open={open} />
      </button>
    );
  }

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <span className={`w-7 h-7 rounded-lg ${tone.bg} flex items-center justify-center shrink-0`}>
        <Icon className={`w-4 h-4 ${tone.text}`} />
      </span>
      <span className="flex-1 min-w-0 text-start">
        <span className={`block text-sm font-bold text-slate-900 truncate`}>{label}</span>
      </span>
      {hasNote && <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400 shrink-0">{note}</span>}
    </div>
  );
}

/**
 * Third-level group heading (e.g. "White Cell Differential" inside Blood Count
 * (CBC)). Collapsible like the sub-category heading, slightly stronger wording.
 */
export function GroupHeader({ category, subcategory, group, note, open, onToggle, className = "" }) {
  const { lang } = useI18n();
  if (!group) return null;
  const label = subgroupLabel(category, subcategory, group, lang);
  const hasNote = note != null && note !== "";

  if (onToggle) {
    return (
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={!!open}
        className={`w-full flex items-center gap-2 min-h-[40px] px-2 py-1.5 rounded-lg text-start transition active:bg-gray-100 dark:active:bg-gray-700/60 ${className}`}
      >
        <span className="flex-1 min-w-0 text-start">
          <span className="block text-[11px] font-bold uppercase tracking-wide text-gray-600 dark:text-gray-300 truncate">{label}</span>
          {hasNote && <span className="block text-[10px] text-gray-500 dark:text-gray-400 mt-0.5">{note}</span>}
        </span>
        <ToggleLabel open={open} compact />
      </button>
    );
  }

  return (
    <div className={`flex items-center justify-between gap-2 px-1 ${className}`}>
      <span className="text-[11px] font-bold uppercase tracking-wide text-gray-600 dark:text-gray-300">{label}</span>
      {hasNote && <span className="text-[10px] text-gray-500 dark:text-gray-400">{note}</span>}
    </div>
  );
}
export function SubcategoryHeader({ category, subcategory, note, open, onToggle, neutral = false, className = "" }) {
  const { lang } = useI18n();
  if (!subcategory) return null;
  const label = subcategoryLabel(category, subcategory, lang);
  const heading = neutral ? NEUTRAL_HEADING : "text-slate-400";
  const hasNote = note != null && note !== "";

  if (onToggle) {
    return (
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={!!open}
        className={`w-full flex items-center gap-2 min-h-[44px] px-2 py-2 rounded-lg text-start transition active:bg-gray-100 dark:active:bg-gray-700/60 ${className}`}
      >
        <span className="flex-1 min-w-0 text-start">
          <span className={`block text-[11px] font-semibold uppercase tracking-wide truncate ${heading}`}>{label}</span>
          {hasNote && <span className="block text-[10px] text-gray-500 dark:text-gray-400 mt-0.5">{note}</span>}
        </span>
        <ToggleLabel open={open} compact />
      </button>
    );
  }

  return (
    <div className={`flex items-center justify-between gap-2 px-1 ${className}`}>
      <span className={`text-[11px] font-semibold uppercase tracking-wide ${heading}`}>{label}</span>
      {hasNote && <span className="text-[10px] text-gray-500 dark:text-gray-400">{note}</span>}
    </div>
  );
}
