import { groupLabel } from "@/lib/catalogue";
import { useI18n } from "@/lib/i18n";
import { categoryTone } from "./catalogueStyle";

/** "Core › Kidney" pill in the category colour. */
export default function CategoryBadge({ category, subcategory, className = "" }) {
  const { lang } = useI18n();
  const tone = categoryTone(category);
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${tone.bg} ${tone.text} ${className}`}>
      {groupLabel(category, subcategory, lang)}
    </span>
  );
}
