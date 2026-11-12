import { groupStyle } from "./catalogueStyle";

/** Round marker icon: sub-category icon in its category colour (grey when `neutral`). */
export default function MarkerIcon({ marker, category, subcategory, size = "md", neutral = false }) {
  const { Icon, bg, color } = groupStyle(category ?? marker?.category, subcategory ?? marker?.subcategory, neutral);
  const dims = size === "lg" ? "w-12 h-12" : size === "sm" ? "w-8 h-8" : "w-10 h-10";
  const iconSize = size === "lg" ? "w-6 h-6" : size === "sm" ? "w-4 h-4" : "w-5 h-5";
  return (
    <span className={`${dims} rounded-full ${bg} flex items-center justify-center shrink-0`}>
      <Icon className={`${iconSize} ${color}`} strokeWidth={2} />
    </span>
  );
}
