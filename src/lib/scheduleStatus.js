// Calendar status for scheduled tests (retest packages and single scheduled
// tests): Upcoming / Tested / Missed, worked out in code from the time frame and
// the saved results — never by the AI. Also the month-grid helpers (report dots,
// swipe direction). Pure JavaScript, shared by the Calendar, Dashboard and the
// reminder notifier.
import { addDaysISO, dateOf, isValidISODate, todayISO } from "./retest";

export const SCHEDULE_STATUSES = ["UPCOMING", "TESTED", "MISSED"];

const norm = (s) => String(s || "").trim().toLowerCase();

function resultMatches(result, markerId, markerName) {
  if (markerId && result.marker_id === markerId) return true;
  return Boolean(markerName) && norm(result.marker_name) === norm(markerName);
}

/** The date a scheduled test was created on; results from this day count. */
export function scheduleSince(event, fallback) {
  const created = dateOf(event?.created_date);
  return isValidISODate(created) ? created : fallback;
}

/**
 * Status of a retest package.
 * Tested: a result on/after the package's creation for every marker.
 * Missed: the day after the end date has come and a marker is still pending.
 * Upcoming: otherwise. `partial` is set when only some markers are done.
 * @param {{ event?: any, items?: any[], results?: any[], today?: string }} [args]
 */
export function packageScheduleStatus({ event, items = [], results = [], today } = {}) {
  const now = isValidISODate(today) ? today : todayISO();
  const start = isValidISODate(event?.start_date) ? event.start_date : dateOf(event?.test_date);
  const end = isValidISODate(event?.end_date) ? event.end_date : start;
  const since = scheduleSince(event, start);
  const active = (items || []).filter((i) => i.state !== "REMOVED");
  const perMarker = active.map((item) => {
    const done =
      item.state === "DONE" ||
      (results || []).some((r) => resultMatches(r, item.marker_id, item.marker_name) && dateOf(r.test_date) >= since);
    return { item, done };
  });
  const total = perMarker.length;
  const done = perMarker.filter((m) => m.done).length;
  let status;
  if (total > 0 && done === total) status = "TESTED";
  else if (isValidISODate(end) && now > end) status = "MISSED";
  else status = "UPCOMING";
  return { status, done, total, partial: done > 0 && done < total, perMarker, start, end };
}

/**
 * Status of a single scheduled test (one marker, one day).
 * @param {{ reminder?: any, results?: any[], today?: string }} [args]
 */
export function singleScheduleStatus({ reminder, results = [], today } = {}) {
  const now = isValidISODate(today) ? today : todayISO();
  const day = dateOf(reminder?.test_date);
  const since = scheduleSince(reminder, day);
  const tested = (results || []).some((r) => resultMatches(r, null, reminder?.marker_name) && dateOf(r.test_date) >= since);
  const status = tested ? "TESTED" : isValidISODate(day) && now > day ? "MISSED" : "UPCOMING";
  return { status, done: tested ? 1 : 0, total: 1, partial: false, perMarker: [], start: day, end: day };
}

/**
 * The early reminder date: `offset` days before the start, at least today.
 * Returns "" when the start is closer than that (never sent late) or offset is 0.
 * @param {{ start?: string, offset?: number, today?: string }} [args]
 */
export function weekBeforeReminderDate({ start, offset = 7, today } = {}) {
  const n = Number(offset);
  if (!isValidISODate(start) || !Number.isFinite(n) || n <= 0) return "";
  const now = isValidISODate(today) ? today : todayISO();
  const date = addDaysISO(start, -n);
  return date >= now ? date : "";
}

/**
 * Results grouped into "reports" per test date: one per source / file.
 * @param {any[]} [results]
 */
export function reportsByDate(results = []) {
  const byDate = new Map();
  for (const r of results || []) {
    const day = dateOf(r.test_date);
    if (!isValidISODate(day)) continue;
    const source = r.source === "OCR_CAMERA" ? "camera" : r.source === "OCR_UPLOAD" ? "upload" : "manual";
    const key = `${source}|${r.attachment_url || ""}`;
    if (!byDate.has(day)) byDate.set(day, new Map());
    const reports = byDate.get(day);
    if (!reports.has(key)) reports.set(key, { source, date: day, count: 0, ids: [], times: [] });
    const rep = reports.get(key);
    rep.count += 1;
    rep.ids.push(r.id);
    const timeKey = `${r.test_time || ""}|${r.time_of_day || "not_specified"}`;
    if ((r.test_time || (r.time_of_day && r.time_of_day !== "not_specified")) && !rep.times.some((item) => item.key === timeKey)) {
      rep.times.push({ key: timeKey, test_time: r.test_time || null, time_of_day: r.time_of_day || "not_specified" });
    }
  }
  return new Map([...byDate].map(([day, m]) => [day, [...m.values()]]));
}

/**
 * Month change for a finished touch gesture: +1 next, -1 previous, 0 ignore.
 * Only a mainly horizontal gesture over `min` px counts. LTR: swipe left = next;
 * RTL reverses it to follow the reading direction.
 */
/** @param {number} dx @param {number} dy @param {{ rtl?: boolean, min?: number }} [opts] */
export function swipeMonthStep(dx, dy, { rtl = false, min = 50 } = {}) {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return 0;
  if (Math.abs(dx) < min || Math.abs(dx) <= Math.abs(dy) * 1.5) return 0;
  const step = dx < 0 ? 1 : -1;
  return rtl ? -step : step;
}

/** First and last day loaded for a month: the month before through the month after. */
export function monthLoadRange(year, month) {
  const pad = (n) => String(n).padStart(2, "0");
  const from = new Date(year, month - 1, 1);
  const to = new Date(year, month + 2, 0);
  return {
    from: `${from.getFullYear()}-${pad(from.getMonth() + 1)}-01`,
    to: `${to.getFullYear()}-${pad(to.getMonth() + 1)}-${pad(to.getDate())}`
  };
}
