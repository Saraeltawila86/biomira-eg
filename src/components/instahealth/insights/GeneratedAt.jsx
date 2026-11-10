import { useI18n } from "@/lib/i18n";

function relativeLabel(date, locale) {
  const diffMs = date.getTime() - Date.now();
  const abs = Math.abs(diffMs);
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const units = [
    ["year", 31536000000],
    ["month", 2592000000],
    ["day", 86400000],
    ["hour", 3600000],
    ["minute", 60000]
  ];
  for (const [unit, ms] of units) {
    if (abs >= ms) return rtf.format(Math.round(diffMs / ms), unit);
  }
  return rtf.format(0, "minute");
}

/**
 * Shows the stored UTC generation time in the user's own time zone, in the
 * selected language, plus a relative label.
 */
export default function GeneratedAt({ iso }) {
  const { t, lang } = useI18n();
  const date = iso ? new Date(iso) : null;
  if (!date || Number.isNaN(date.getTime())) return null;

  const locale = lang === "ar" ? "ar-EG" : "en-GB";
  const absolute = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(date);

  return (
    <p className="text-xs text-slate-400 text-center pt-2">
      {t("insights.generatedOn")} {absolute} · {relativeLabel(date, locale)}
    </p>
  );
}