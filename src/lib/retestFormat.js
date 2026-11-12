// The two ways retest windows are written out for a member: the short range on a
// chip ("Nov 10 – Nov 15") and the full window ("5 days, from Nov 10 to Nov 15").
// Both read the selected language, so Arabic comes out RTL with its own month
// names.
import { useI18n } from "./i18n";
import { fillText } from "./i18nCatalogue";
import { dateFromISO, daysBetweenISO, isValidISODate } from "./retest";

export function useRetestFormat() {
  const { t, formatDate } = useI18n();

  /** "Nov 10" / "10 نوفمبر" for a 'YYYY-MM-DD' window date. */
  const day = (iso) => {
    const d = dateFromISO(iso);
    return d ? formatDate(d, { month: "short", day: "numeric" }) : "";
  };

  /** "Nov 10 – Nov 15", or one date when the window is a single day. */
  const shortRange = (start, end) => {
    if (!isValidISODate(start)) return "";
    if (!isValidISODate(end) || start === end) return day(start);
    return `${day(start)} – ${day(end)}`;
  };

  /** "5 days, from Nov 10 to Nov 15" for a package's time frame. */
  const windowLabel = (start, end, days) =>
    fillText(t("retest.daysFromTo"), {
      n: Number.isFinite(Number(days)) ? Number(days) : Math.max(1, daysBetweenISO(start, end)),
      start: day(start),
      end: day(end)
    });

  return { day, shortRange, windowLabel };
}
