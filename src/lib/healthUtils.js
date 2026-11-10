import {
  Zap, Activity, Droplet, Sun, Shield, HeartPulse, TestTube, FlaskConical, Heart, Beaker, Percent, Brain, Pill, Leaf, Atom
} from "lucide-react";

export const CATEGORIES = ["Core", "Lipids", "Nutrients"];

export const STATUS_LABELS = {
  OPTIMAL: "Normal",
  SLIGHTLY_OUTSIDE: "Slightly Outside",
  NEEDS_ATTENTION: "Needs Attention",
  NOT_TESTED: "Not Tested"
};

// Status and reference limits live in one place: @/lib/referenceRange.
export { calculateStatusFromLimits, resolveLimits, statusForResult } from "./referenceRange";

export const STATUS_STYLES = {
  OPTIMAL: "bg-emerald-50 text-emerald-700",
  SLIGHTLY_OUTSIDE: "bg-amber-50 text-amber-700",
  NEEDS_ATTENTION: "bg-rose-50 text-rose-700",
  NOT_TESTED: "bg-blue-50 text-blue-700"
};

export const STATUS_DOT = {
  OPTIMAL: "bg-emerald-500",
  SLIGHTLY_OUTSIDE: "bg-amber-500",
  NEEDS_ATTENTION: "bg-rose-500",
  NOT_TESTED: "bg-blue-500"
};

export function formatRange(marker) {
  return `${marker.optimal_lower} - ${marker.optimal_upper} ${marker.unit}`;
}

export const MARKER_ICONS = {
  "Fasting Glucose": { Icon: Zap, bg: "bg-pink-50", color: "text-pink-500" },
  "HbA1c": { Icon: Activity, bg: "bg-emerald-50", color: "text-emerald-500" },
  "Uric Acid": { Icon: Droplet, bg: "bg-orange-50", color: "text-orange-500" },
  "TSH": { Icon: Brain, bg: "bg-purple-50", color: "text-purple-500" },
  "Free T3": { Icon: Activity, bg: "bg-purple-50", color: "text-purple-500" },
  "Free T4": { Icon: Activity, bg: "bg-indigo-50", color: "text-indigo-500" },
  "ALT": { Icon: FlaskConical, bg: "bg-amber-50", color: "text-amber-500" },
  "AST": { Icon: FlaskConical, bg: "bg-yellow-50", color: "text-yellow-500" },
  "GGT": { Icon: FlaskConical, bg: "bg-orange-50", color: "text-orange-500" },
  "Bilirubin (Total)": { Icon: Droplet, bg: "bg-yellow-50", color: "text-yellow-500" },
  "Creatinine": { Icon: FlaskConical, bg: "bg-blue-50", color: "text-blue-500" },
  "BUN": { Icon: FlaskConical, bg: "bg-cyan-50", color: "text-cyan-500" },
  "hs-CRP": { Icon: Activity, bg: "bg-rose-50", color: "text-rose-500" },
  "Sodium": { Icon: Zap, bg: "bg-cyan-50", color: "text-cyan-500" },
  "Total Cholesterol": { Icon: Heart, bg: "bg-rose-50", color: "text-rose-500" },
  "LDL-C": { Icon: Shield, bg: "bg-rose-50", color: "text-rose-500" },
  "HDL-C": { Icon: HeartPulse, bg: "bg-emerald-50", color: "text-emerald-500" },
  "Triglycerides": { Icon: FlaskConical, bg: "bg-orange-50", color: "text-orange-500" },
  "ApoB": { Icon: Shield, bg: "bg-rose-50", color: "text-rose-500" },
  "Lp(a)": { Icon: HeartPulse, bg: "bg-rose-50", color: "text-rose-500" },
  "Vitamin D (25-OH)": { Icon: Sun, bg: "bg-amber-50", color: "text-amber-500" },
  "Vitamin B12": { Icon: Pill, bg: "bg-purple-50", color: "text-purple-500" },
  "Folate": { Icon: Leaf, bg: "bg-green-50", color: "text-green-500" },
  "Ferritin": { Icon: Droplet, bg: "bg-emerald-50", color: "text-emerald-500" },
  "Iron": { Icon: Droplet, bg: "bg-orange-50", color: "text-orange-500" },
  "Magnesium": { Icon: Atom, bg: "bg-cyan-50", color: "text-cyan-500" },
  "Zinc": { Icon: Shield, bg: "bg-amber-50", color: "text-amber-500" },
  "Selenium": { Icon: Sun, bg: "bg-amber-50", color: "text-amber-500" },
  "Copper": { Icon: Droplet, bg: "bg-orange-50", color: "text-orange-500" },
  "Blood Test": { Icon: TestTube, bg: "bg-blue-50", color: "text-blue-500" },
  "Lipid Profile": { Icon: TestTube, bg: "bg-blue-50", color: "text-blue-500" }
};

export function getMarkerIcon(name) {
  return MARKER_ICONS[name] || { Icon: TestTube, bg: "bg-blue-50", color: "text-blue-500" };
}

export const UNIT_CONVERSIONS = {
  "Fasting Glucose": { "mg/dL→mmol/L": 0.0555, "mmol/L→mg/dL": 18.018 },
  "HbA1c": { "%→mmol/mol": (v) => (v - 2.15) * 10.929, "mmol/mol→%": (v) => v / 10.929 + 2.15 },
  "Uric Acid": { "mg/dL→µmol/L": 59.48, "µmol/L→mg/dL": 0.01681 },
  "Free T3": { "pg/mL→pmol/L": 1.536, "pmol/L→pg/mL": 0.651 },
  "Free T4": { "ng/dL→pmol/L": 12.87, "pmol/L→ng/dL": 0.0777 },
  "Bilirubin (Total)": { "mg/dL→µmol/L": 17.1, "µmol/L→mg/dL": 0.0585 },
  "Creatinine": { "mg/dL→µmol/L": 88.4, "µmol/L→mg/dL": 0.01131 },
  "BUN": { "mg/dL→mmol/L": 0.357, "mmol/L→mg/dL": 2.801 },
  "Sodium": { "mEq/L→mmol/L": 1, "mmol/L→mEq/L": 1 },
  "Total Cholesterol": { "mg/dL→mmol/L": 0.0259, "mmol/L→mg/dL": 38.67 },
  "LDL-C": { "mg/dL→mmol/L": 0.0259, "mmol/L→mg/dL": 38.67 },
  "HDL-C": { "mg/dL→mmol/L": 0.0259, "mmol/L→mg/dL": 38.67 },
  "Triglycerides": { "mg/dL→mmol/L": 0.0113, "mmol/L→mg/dL": 88.5 },
  "ApoB": { "mg/dL→g/L": 0.01, "g/L→mg/dL": 100 },
  "Lp(a)": { "mg/dL→nmol/L": 2.4, "nmol/L→mg/dL": 0.4167 },
  "Vitamin D (25-OH)": { "ng/mL→nmol/L": 2.496, "nmol/L→ng/mL": 0.4006 },
  "Vitamin B12": { "pg/mL→pmol/L": 0.738, "pmol/L→pg/mL": 1.355 },
  "Folate": { "ng/mL→nmol/L": 2.266, "nmol/L→ng/mL": 0.4413 },
  "Ferritin": { "ng/mL→pmol/L": 2.247, "pmol/L→ng/mL": 0.445, "ng/mL→µg/L": 1, "µg/L→ng/mL": 1 },
  "Iron": { "µg/dL→µmol/L": 0.179, "µmol/L→µg/dL": 5.585, "mcg/dL→µmol/L": 0.179, "µmol/L→mcg/dL": 5.585 },
  "Magnesium": { "mg/dL→mmol/L": 0.411, "mmol/L→mg/dL": 2.433 },
  "Zinc": { "µg/dL→µmol/L": 0.153, "µmol/L→µg/dL": 6.536 },
  "Selenium": { "µg/L→µmol/L": 0.0127, "µmol/L→µg/L": 78.74 },
  "Copper": { "µg/dL→µmol/L": 0.157, "µmol/L→µg/dL": 6.369 }
};

export function convertValue(value, fromUnit, toUnit, markerName) {
  if (fromUnit === toUnit || fromUnit?.toLowerCase() === toUnit?.toLowerCase()) return value;
  const conversions = UNIT_CONVERSIONS[markerName];
  if (!conversions) return null;
  const key = `${fromUnit}→${toUnit}`;
  const factor = conversions[key];
  if (factor == null) return null;
  return typeof factor === "function" ? factor(value) : value * factor;
}

export const MARKER_UNIT_OPTIONS = {
  "Fasting Glucose": ["mg/dL", "mmol/L"],
  "HbA1c": ["%", "mmol/mol"],
  "Uric Acid": ["mg/dL", "µmol/L"],
  "TSH": ["mIU/L"],
  "Free T3": ["pg/mL", "pmol/L"],
  "Free T4": ["ng/dL", "pmol/L"],
  "ALT": ["U/L"],
  "AST": ["U/L"],
  "GGT": ["U/L"],
  "Bilirubin (Total)": ["mg/dL", "µmol/L"],
  "Creatinine": ["mg/dL", "µmol/L"],
  "BUN": ["mg/dL", "mmol/L"],
  "hs-CRP": ["mg/L"],
  "Sodium": ["mEq/L", "mmol/L"],
  "Total Cholesterol": ["mg/dL", "mmol/L"],
  "LDL-C": ["mg/dL", "mmol/L"],
  "HDL-C": ["mg/dL", "mmol/L"],
  "Triglycerides": ["mg/dL", "mmol/L"],
  "ApoB": ["mg/dL", "g/L"],
  "Lp(a)": ["mg/dL", "nmol/L"],
  "Vitamin D (25-OH)": ["ng/mL", "nmol/L"],
  "Vitamin B12": ["pg/mL", "pmol/L"],
  "Folate": ["ng/mL", "nmol/L"],
  "Ferritin": ["ng/mL", "pmol/L"],
  "Iron": ["mcg/dL", "µmol/L"],
  "Magnesium": ["mg/dL", "mmol/L"],
  "Zinc": ["µg/dL", "µmol/L"],
  "Selenium": ["µg/L", "µmol/L"],
  "Copper": ["µg/dL", "µmol/L"]
};

export function getTrendColor(marker, dir) {
  const goodDir = marker?.good_direction || "neutral";
  if (dir === "stable" || goodDir === "neutral") return "text-slate-500";
  const isIncrease = dir === "up";
  const isGood = (goodDir === "increase_good" && isIncrease) || (goodDir === "increase_bad" && !isIncrease);
  return isGood ? "text-emerald-600" : "text-rose-600";
}