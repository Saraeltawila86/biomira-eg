import { groupLabel } from "@/lib/catalogue";
import { useI18n } from "@/lib/i18n";
import { NEUTRAL_TONE, categoryTone } from "./catalogueStyle";

/** Blue category wording; preserve the existing badge background. */
export default function CategoryBadge({ category, subcategory, neutral = false, className = "" }) {
  const { lang } = useI18n();
  const tone = neutral ? NEUTRAL_TONE : categoryTone(category);
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${tone.bg} text-category-label ${className}`}>
      {groupLabel(category, subcategory, lang)}
    </span>
  );
}
