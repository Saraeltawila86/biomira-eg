// Colours and icons per category / sub-category (the same everywhere).
import {
  Activity, Atom, Beaker, Dna, Droplet, Flame, FlaskConical, Gem, Heart, HeartPulse, Leaf, Sun, TestTube, Zap
} from "lucide-react";
import { categoryInfo, subcategoryInfo } from "@/lib/catalogue";

const ICONS = { Activity, Atom, Beaker, Dna, Droplet, Flame, FlaskConical, Gem, Heart, HeartPulse, Leaf, Sun, TestTube, Zap };

const TONES = {
  sky: { bg: "bg-sky-50", text: "text-sky-600", solid: "bg-sky-500", border: "border-sky-200", hex: "#0284c7" },
  rose: { bg: "bg-rose-50", text: "text-rose-600", solid: "bg-rose-500", border: "border-rose-200", hex: "#e11d48" },
  amber: { bg: "bg-amber-50", text: "text-amber-600", solid: "bg-amber-500", border: "border-amber-200", hex: "#d97706" },
  slate: { bg: "bg-slate-100", text: "text-slate-500", solid: "bg-slate-400", border: "border-slate-200", hex: "#64748b" },
};

/**
 * Grey used where a group must not read as a status: dark grey in light mode
 * (#374151), a readable light grey in dark mode.
 */
export const NEUTRAL_TONE = {
  bg: "bg-gray-100 dark:bg-gray-700",
  text: "text-gray-600 dark:text-gray-300",
  solid: "bg-gray-400",
  border: "border-gray-200 dark:border-gray-700",
  hex: "#4b5563",
};
export const NEUTRAL_HEADING = "text-gray-700 dark:text-gray-300";

export function categoryTone(categoryKey) {
  return TONES[categoryInfo(categoryKey).tone] || TONES.slate;
}

export function categoryIcon(categoryKey) {
  return ICONS[categoryInfo(categoryKey).icon] || TestTube;
}

/** Icon of a marker / result: its sub-category icon, coloured by category (or grey). */
export function groupStyle(categoryKey, subKey, neutral = false) {
  const tone = neutral ? NEUTRAL_TONE : categoryTone(categoryKey);
  const sub = subcategoryInfo(categoryKey, subKey);
  const Icon = ICONS[sub?.icon] || categoryIcon(categoryKey);
  return { Icon, bg: tone.bg, color: tone.text, tone };
}
