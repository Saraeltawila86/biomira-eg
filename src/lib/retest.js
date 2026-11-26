// Retest timing: the rules that turn an out-of-range result into a suggested
// retest window, and the packages those windows are grouped into so the member
// makes one lab visit.
//
// Every number comes from the admin-editable timing table (retest_config +
// retest_settings) or from the app defaults below — never from the AI, which is
// never called for this feature.
//
// Dates are plain 'YYYY-MM-DD' strings handled in the viewer's own day, so an
// all-day window can never shift to another day. Pure JavaScript (no React),
// shared by the screens and the server helpers.

export const RETEST_APP_DEFAULTS = {
  intervalWeeksNeedsAttention: 4,
  intervalWeeksSlightlyOutside: 8,
  windowDays: 5,
  minimumWeeks: 2,
  groupingGapDays: 7,
  reminderFirstDayOffsetDays: 0,
  reminderBeforeLastDayOffsetDays: 1,
  reminderWeekBeforeOffsetDays: 7,
  reminderTime: "09:00"
};

const DAY_MS = 86400000;

// ------------------------------------------------------------------ dates

/** 'YYYY-MM-DD' for a Date (or a date string) in the viewer's own day. */
export function toISODate(value) {
  const d = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** 'YYYY-MM-DD' for the day the member is in right now. */
export function todayISO() {
  return toISODate(new Date());
}

/** A 'YYYY-MM-DD' string as a local Date at midnight — never a UTC midnight. */
export function dateFromISO(iso) {
  const parts = String(iso || "").slice(0, 10).split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return Number.isFinite(d.getTime()) ? d : null;
}

/** True for a real 'YYYY-MM-DD' date. */
export function isValidISODate(iso) {
  return Boolean(dateFromISO(iso));
}

/** The same date n days later (or earlier with a negative n). */
export function addDaysISO(iso, days) {
  const d = dateFromISO(iso);
  const n = Number(days);
  if (!d || !Number.isFinite(n)) return "";
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

export function addWeeksISO(iso, weeks) {
  return addDaysISO(iso, Number(weeks) * 7);
}

/** Whole days from `a` to `b` (positive when b is later). */
export function daysBetweenISO(a, b) {
  const da = dateFromISO(a);
  const db = dateFromISO(b);
  if (!da || !db) return 0;
  return Math.round((db.getTime() - da.getTime()) / DAY_MS);
}

/** A stored test_date (date or full timestamp) as 'YYYY-MM-DD'. */
export function dateOf(value) {
  if (!value) return "";
  if (value instanceof Date) return toISODate(value);
  const text = String(value);
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10);
  const d = new Date(text);
  return Number.isFinite(d.getTime()) ? toISODate(d) : "";
}

// ------------------------------------------------------------------ config

const int = (value, fallback, min = 1) => {
  const n = Number(value);
  return Number.isFinite(n) && n >= min ? Math.round(n) : fallback;
};

/**
 * The global timing knobs. A missing row (or a broken one) falls back to the
 * app defaults, so the screen never shows an empty table.
 */
export function retestConfigFromRow(row) {
  const src = row && typeof row === "object" ? row : {};
  return {
    intervalWeeksNeedsAttention: int(src.default_interval_weeks_needs_attention, RETEST_APP_DEFAULTS.intervalWeeksNeedsAttention),
    intervalWeeksSlightlyOutside: int(src.default_interval_weeks_slightly_outside, RETEST_APP_DEFAULTS.intervalWeeksSlightlyOutside),
    windowDays: int(src.default_window_days, RETEST_APP_DEFAULTS.windowDays),
    minimumWeeks: int(src.minimum_weeks, RETEST_APP_DEFAULTS.minimumWeeks),
    groupingGapDays: int(src.grouping_gap_days, RETEST_APP_DEFAULTS.groupingGapDays, 0),
    reminderFirstDayOffsetDays: int(src.reminder_first_day_offset_days, RETEST_APP_DEFAULTS.reminderFirstDayOffsetDays, 0),
    reminderBeforeLastDayOffsetDays: int(src.reminder_before_last_day_offset_days, RETEST_APP_DEFAULTS.reminderBeforeLastDayOffsetDays, 0),
    reminderWeekBeforeOffsetDays: int(src.reminder_week_before_offset_days, RETEST_APP_DEFAULTS.reminderWeekBeforeOffsetDays, 0),
    reminderTime: /^\d{2}:\d{2}$/.test(String(src.reminder_time || "")) ? src.reminder_time : RETEST_APP_DEFAULTS.reminderTime
  };
}

/** Timing rows keyed by marker id, so a lookup never scans the list. */
export function retestSettingsByMarker(rows) {
  const map = new Map();
  for (const row of rows || []) {
    if (!row?.marker_id) continue;
    map.set(row.marker_id, {
      id: row.id,
      markerId: row.marker_id,
      intervalWeeksNeedsAttention: int(row.interval_weeks_needs_attention, RETEST_APP_DEFAULTS.intervalWeeksNeedsAttention),
      intervalWeeksSlightlyOutside: int(row.interval_weeks_slightly_outside, RETEST_APP_DEFAULTS.intervalWeeksSlightlyOutside),
      windowDays: int(row.window_days, RETEST_APP_DEFAULTS.windowDays),
      defaultIntervalWeeksNeedsAttention: int(row.default_interval_weeks_needs_attention, RETEST_APP_DEFAULTS.intervalWeeksNeedsAttention),
      defaultIntervalWeeksSlightlyOutside: int(row.default_interval_weeks_slightly_outside, RETEST_APP_DEFAULTS.intervalWeeksSlightlyOutside),
      defaultWindowDays: int(row.default_window_days, RETEST_APP_DEFAULTS.windowDays),
      edited:
        int(row.interval_weeks_needs_attention, 0) !== int(row.default_interval_weeks_needs_attention, -1) ||
        int(row.interval_weeks_slightly_outside, 0) !== int(row.default_interval_weeks_slightly_outside, -1) ||
        int(row.window_days, 0) !== int(row.default_window_days, -1)
    });
  }
  return map;
}

// ------------------------------------------------------------------ intervals

/**
 * Weeks before a retest for a marker in its current status: the marker's own
 * entry when it has one, else the general default.
 */
export function intervalWeeksFor({ marker, status, config, settings } = {}) {
  const cfg = config || retestConfigFromRow(null);
  const key = status === "NEEDS_ATTENTION" ? "intervalWeeksNeedsAttention" : "intervalWeeksSlightlyOutside";
  const entry = settings?.get?.(marker?.id);
  const n = Number(entry?.[key]);
  return Number.isFinite(n) && n >= 1 ? Math.round(n) : cfg[key];
}

/** How many days long the retest window is for a marker. */
export function windowDaysFor({ marker, config, settings } = {}) {
  const cfg = config || retestConfigFromRow(null);
  const n = Number(settings?.get?.(marker?.id)?.windowDays);
  return Number.isFinite(n) && n >= 1 ? Math.round(n) : cfg.windowDays;
}

/**
 * The suggested retest window for one marker.
 *
 * start = the marker's latest result + the interval for its current status,
 * never sooner than the minimum interval after that result. A start already in
 * the past means the retest is due: the window begins tomorrow.
 * end = start + the window length in days.
 */
export function suggestRetestWindow({ marker, status, latestDate, config, settings, today } = {}) {
  const cfg = config || retestConfigFromRow(null);
  const now = isValidISODate(today) ? today : todayISO();
  const weeks = intervalWeeksFor({ marker, status, config: cfg, settings });
  const windowDays = windowDaysFor({ marker, config: cfg, settings });
  const lastDate = isValidISODate(latestDate) ? latestDate : now;

  let start = addWeeksISO(lastDate, weeks);
  const earliest = addWeeksISO(lastDate, cfg.minimumWeeks);
  if (daysBetweenISO(start, earliest) > 0) start = earliest;

  const overdue = daysBetweenISO(start, now) > 0;
  if (overdue) start = addDaysISO(now, 1);

  return { start, end: addDaysISO(start, windowDays), windowDays, weeks, overdue, lastDate, status };
}

// ------------------------------------------------------------------ packages

/**
 * Group markers whose suggested starts fall within the config gap of each other
 * into one lab visit. A package starts on the latest suggested start inside it
 * and lasts the longest window in it. Packages come out in date order.
 *
 * items: [{ marker, status, result, suggestion }] — suggestion from
 * suggestRetestWindow.
 */
export function buildRetestPackages(items, config) {
  const cfg = config || retestConfigFromRow(null);
  const gap = cfg.groupingGapDays;
  const sorted = [...(items || [])].sort((a, b) =>
    String(a?.suggestion?.start || "").localeCompare(String(b?.suggestion?.start || ""))
  );

  const groups = [];
  for (const item of sorted) {
    const start = item?.suggestion?.start;
    if (!isValidISODate(start)) continue;
    const last = groups[groups.length - 1];
    if (last && daysBetweenISO(last.latestStart, start) <= gap) {
      last.items.push(item);
      if (daysBetweenISO(last.latestStart, start) > 0) last.latestStart = start;
      last.windowDays = Math.max(last.windowDays, Number(item.suggestion.windowDays) || cfg.windowDays);
      continue;
    }
    groups.push({ items: [item], latestStart: start, windowDays: Number(item.suggestion.windowDays) || cfg.windowDays });
  }

  return groups.map((group, index) => ({
    id: group.items.map((i) => i.marker?.id).filter(Boolean).sort().join("|"),
    order: index + 1,
    start: group.latestStart,
    end: addDaysISO(group.latestStart, group.windowDays),
    windowDays: group.windowDays,
    items: group.items
  }));
}

// ------------------------------------------------------------------ fasting

// Glucose, insulin and HbA1c-related tests, and every lipid, are the ones a lab
// usually asks the member to fast for.
const FASTING_NAME = /glucose|insulin|hb\s?c?\s?a1c|a1c/i;

/** True when a marker is one the lab usually measures fasting. */
export function markerNeedsFasting(marker) {
  if (!marker) return false;
  if (marker.category === "Lipids") return true;
  const names = [marker.name, marker.subtitle, ...(Array.isArray(marker.aliases) ? marker.aliases : [])].filter(Boolean).join(" ");
  return FASTING_NAME.test(names);
}

/** True when any marker in a package is a fasting one. */
export function packageNeedsFasting(markers) {
  return (markers || []).some(markerNeedsFasting);
}

// ------------------------------------------------------------------ state

/**
 * What the Priority Focus chip says for a planned marker:
 * planned (still ahead) / due (inside the window) / overdue (it has passed).
 */
export function retestChipState({ start, end, today } = {}) {
  if (!isValidISODate(start) || !isValidISODate(end)) return "none";
  const now = isValidISODate(today) ? today : todayISO();
  if (daysBetweenISO(end, now) > 0) return "overdue";
  if (daysBetweenISO(start, now) >= 0) return "due";
  return "planned";
}

/**
 * A package the member still has to act on: not completed or dismissed, and its
 * window has not passed yet. An overdue package is not "active" — its markers
 * stay in Priority Focus so a new one can be planned.
 */
export function packageIsActive(event, today) {
  if (!event) return false;
  if (event.status === "COMPLETED" || event.status === "DISMISSED") return false;
  const end = isValidISODate(event.end_date) ? event.end_date : dateOf(event.test_date);
  if (!isValidISODate(end)) return true;
  return daysBetweenISO(end, isValidISODate(today) ? today : todayISO()) <= 0;
}

/**
 * marker id -> the active package it is already scheduled in, so the sheet can
 * show "Scheduled: 10-15 Nov" instead of offering it again. The newest planned
 * package wins when a marker somehow sits in two.
 */
export function scheduledByMarker(events, items, today) {
  const now = isValidISODate(today) ? today : todayISO();
  const byEvent = new Map();
  for (const item of items || []) {
    if (item.state !== "ACTIVE") continue;
    if (!byEvent.has(item.event_id)) byEvent.set(item.event_id, []);
    byEvent.get(item.event_id).push(item);
  }

  const scheduled = new Map();
  for (const event of events || []) {
    if (!packageIsActive(event, now)) continue;
    const members = byEvent.get(event.id);
    if (!members || !members.length) continue;
    for (const member of members) {
      const current = scheduled.get(member.marker_id);
      if (current && String(current.event.start_date || "") >= String(event.start_date || "")) continue;
      scheduled.set(member.marker_id, {
        event,
        start: isValidISODate(event.start_date) ? event.start_date : dateOf(event.test_date),
        end: isValidISODate(event.end_date) ? event.end_date : dateOf(event.test_date)
      });
    }
  }
  return scheduled;
}

/** The two reminder dates for a window, honouring the config offsets. */
export function reminderDatesFor({ start, end, config, today } = {}) {
  const cfg = config || retestConfigFromRow(null);
  const now = isValidISODate(today) ? today : todayISO();
  const dates = [
    addDaysISO(start, cfg.reminderFirstDayOffsetDays),
    addDaysISO(end, -cfg.reminderBeforeLastDayOffsetDays)
  ].filter((d) => isValidISODate(d) && daysBetweenISO(d, now) <= 0);
  return [...new Set(dates)].sort();
}
