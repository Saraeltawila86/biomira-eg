export const TIME_OF_DAY_VALUES = ["not_specified", "morning", "afternoon", "evening", "night"];
export const CONTEXT_TAG_VALUES = ["fasting", "after_meal", "random", "before_medication", "after_medication"];

const PERIOD_MINUTES = { morning: 8 * 60, afternoon: 14 * 60, evening: 19 * 60, night: 23 * 60 };

export function normalizeTestTime(value) {
  const match = /^(\d{1,2}):(\d{2})/.exec(String(value || "").trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function timeOfDayFromTime(value) {
  const time = normalizeTestTime(value);
  if (!time) return "not_specified";
  const minutes = Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
  if (minutes >= 5 * 60 && minutes < 12 * 60) return "morning";
  if (minutes >= 12 * 60 && minutes < 17 * 60) return "afternoon";
  if (minutes >= 17 * 60 && minutes < 21 * 60) return "evening";
  return "night";
}

export function specifiedPeriod(result) {
  return TIME_OF_DAY_VALUES.includes(result?.time_of_day) && result.time_of_day !== "not_specified"
    ? result.time_of_day
    : "";
}

/** Different exact times are separate; otherwise two different named periods are separate. */
export function sameDayMeasurementsConflict(a, b) {
  if (!a || !b || a.marker_id !== b.marker_id || String(a.test_date || "").slice(0, 10) !== String(b.test_date || "").slice(0, 10)) return false;
  const aTime = normalizeTestTime(a.test_time);
  const bTime = normalizeTestTime(b.test_time);
  if (aTime && bTime) return aTime === bTime;
  return !specifiedPeriod(a) || !specifiedPeriod(b) || specifiedPeriod(a) === specifiedPeriod(b);
}

export function resultSortMinutes(result) {
  const exact = normalizeTestTime(result?.test_time);
  if (exact) return Number(exact.slice(0, 2)) * 60 + Number(exact.slice(3, 5));
  return PERIOD_MINUTES[specifiedPeriod(result)] ?? -1;
}

/** Date, local sample time/period, then saved order. No timezone conversion. */
export function compareResultsChronologically(a, b) {
  return String(a?.test_date || "").localeCompare(String(b?.test_date || ""))
    || resultSortMinutes(a) - resultSortMinutes(b)
    || String(a?.created_date || "").localeCompare(String(b?.created_date || ""))
    || String(a?.id || "").localeCompare(String(b?.id || ""));
}

export function formatResultTime(result, t, lang = "en") {
  const exact = normalizeTestTime(result?.test_time);
  if (exact) {
    const date = new Date(Date.UTC(2000, 0, 1, Number(exact.slice(0, 2)), Number(exact.slice(3, 5))));
    return new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-GB", {
      hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "UTC"
    }).format(date);
  }
  const period = specifiedPeriod(result);
  return period ? t(`resultTime.${period}`) : "";
}

export function markerSupportsContext(markerOrResult) {
  const item = markerOrResult || {};
  if (item.category === "Lipids") return true;
  const text = `${item.catalogue_key || ""} ${item.name || ""} ${item.marker_name || ""} ${item.name_ar || ""}`.toLowerCase();
  return /glucose|insulin|triglycer|cortisol|lipid|gluk|جلوكوز|سكر|أنسولين|إنسولين|كورتيزول|دهون/.test(text);
}
