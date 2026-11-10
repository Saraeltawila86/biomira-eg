import { useI18n } from "@/lib/i18n";

const STATUS_STYLES = {
  OPTIMAL: { label: "insights.statusOptimal", className: "bg-emerald-50 text-emerald-700" },
  SLIGHTLY_OUTSIDE: { label: "insights.statusSlightly", className: "bg-amber-50 text-amber-700" },
  NEEDS_ATTENTION: { label: "insights.statusAttention", className: "bg-rose-50 text-rose-700" }
};

export function statusLabel(t, status) {
  const style = STATUS_STYLES[status];
  return style ? t(style.label) : status || "";
}

export function statusClassName(status) {
  return STATUS_STYLES[status]?.className || "bg-slate-100 text-slate-600";
}

/** Formats a number with the selected language's digits/grouping. */
export function useNumberFormat() {
  const { lang } = useI18n();
  const locale = lang === "ar" ? "ar-EG" : "en-US";
  return (value) => {
    const number = Number(value);
    if (!Number.isFinite(number)) return String(value ?? "");
    return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(number);
  };
}

/** Replaces {placeholders} in a translated string. */
export function fill(template, values) {
  return Object.entries(values).reduce(
    (text, [key, value]) => text.replace(new RegExp(`\\{${key}\\}`, "g"), String(value)),
    template
  );
}