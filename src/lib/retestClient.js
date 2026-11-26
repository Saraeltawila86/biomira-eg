// Everything the screens need for the "Plan retest" feature: the timing rules,
// the member's retest packages, and the calls that create, change or cancel one.
//
// A package is one Calendar event (kind "RETEST_PACKAGE") spanning its date
// range, the markers linked to it in retest_package_items, and the reminder rows
// it owns (kind "RETEST_REMINDER") that the existing reminder system fires.
import { api } from "@/api/client";
import {
  addDaysISO,
  dateOf,
  isValidISODate,
  packageNeedsFasting,
  retestConfigFromRow,
  retestSettingsByMarker,
  reminderDatesFor,
  scheduledByMarker
} from "./retest";
import { packageScheduleStatus, weekBeforeReminderDate } from "./scheduleStatus";

let rulesCache = null;
let rulesPromise = null;

/**
 * The timing rules: the global knobs plus every marker's own entry.
 * Falls back to the app defaults when the table cannot be read.
 */
export function loadRetestRules({ force = false } = {}) {
  if (!rulesCache || force) {
    rulesPromise = Promise.all([
      api.entities.RetestConfig.get("general").catch(() => null),
      api.entities.RetestSetting.list("created_date", 1000).catch(() => [])
    ])
      .then(([row, rows]) => {
        rulesCache = { config: retestConfigFromRow(row), settings: retestSettingsByMarker(rows) };
        return rulesCache;
      })
      .catch(() => rulesCache || { config: retestConfigFromRow(null), settings: new Map() });
  }
  return rulesPromise || Promise.resolve(rulesCache);
}

/** Call after the admin edits the timing rules so every screen re-reads them. */
export function invalidateRetestRules() {
  rulesCache = null;
  rulesPromise = null;
}

/** The member's retest packages: their calendar events plus their marker links. */
export async function loadRetestPackages() {
  const [events, items] = await Promise.all([
    api.entities.TestReminder.filter({ kind: "RETEST_PACKAGE" }, "-start_date", 100).catch(() => []),
    api.entities.RetestPackageItem.list("created_date", 1000).catch(() => [])
  ]);
  return { events: events || [], items: items || [] };
}

/** marker id -> the package it is already scheduled in. */
export function scheduledPackages(events, items, today) {
  return scheduledByMarker(events, items, today);
}

/**
 * The text stored on a package event: its markers, the fasting note when one of
 * them is usually measured fasting, and the general-guidance disclaimer.
 * The caller passes the translated strings so the event reads in the language
 * the member was using when they planned it.
 */
export function packageDescription({ names, fasting, fastingNote, disclaimer }) {
  return [names.join(", "), fasting ? fastingNote : "", disclaimer].filter(Boolean).join("\n");
}

/** The markers a package holds, as the detail sheet shows them. */
export function packageMarkers(items, markers = []) {
  const byId = new Map((markers || []).map((m) => [m.id, m]));
  return (items || []).map((item) => ({ ...item, marker: byId.get(item.marker_id) || null }));
}

// ------------------------------------------------------------------ write

async function writeReminders(eventId, start, end, config, description) {
  // Replacing the window means replacing its reminders.
  await api.entities.TestReminder.deleteMany({ parent_event_id: eventId }).catch(() => null);
  const cfg = config || {};
  const time = cfg.reminderTime || "09:00";
  const dates = reminderDatesFor({ start, end, config });
  const base = {
    kind: "RETEST_REMINDER",
    parent_event_id: eventId,
    marker_name: String(description || "").split("\n")[0] || "Retest",
    start_date: start,
    end_date: end,
    test_time: time,
    status: "UPCOMING",
    description
  };
  // 1 week before the start; skipped (never sent late) when the start is closer.
  const early = weekBeforeReminderDate({ start, offset: cfg.reminderWeekBeforeOffsetDays ?? 7 });
  if (early && !dates.includes(early)) {
    await api.entities.TestReminder.create({ ...base, test_date: early, status_label: "WEEK_BEFORE" });
  }
  for (const date of dates) {
    await api.entities.TestReminder.create({ ...base, test_date: date, status_label: "Reminder" });
  }
  return early ? [early, ...dates] : dates;
}

/**
 * Create one Calendar event per package, with its markers and its reminders.
 * Only ever called after the member pressed "Confirm".
 */
export async function createRetestPackages(packages, { config, descriptionFor }) {
  const created = [];
  for (const pkg of packages || []) {
    const description = descriptionFor(pkg);
    const event = await api.entities.TestReminder.create({
      kind: "RETEST_PACKAGE",
      marker_name: pkg.title || "Retest package",
      title: pkg.title || "Retest package",
      description,
      start_date: pkg.start,
      end_date: pkg.end,
      test_date: pkg.start,
      test_time: null,
      status: "UPCOMING",
      status_label: pkg.title || "Retest package"
    });
    await api.entities.RetestPackageItem.bulkCreate(
      pkg.items.map((entry) => ({
        event_id: event.id,
        marker_id: entry.marker.id,
        marker_name: entry.marker.name || "",
        status: entry.status || "",
        value: entry.result?.value ?? null,
        unit: entry.result?.unit ?? entry.marker.unit ?? "",
        state: "ACTIVE"
      }))
    );
    await writeReminders(event.id, pkg.start, pkg.end, config, description);
    created.push(event);
  }
  return created;
}

/**
 * Move a package to a new window (or change its markers) and re-issue its
 * reminders from the new dates.
 */
export async function updateRetestPackage(event, { start, end, config, description }) {
  const row = { description };
  if (isValidISODate(start)) {
    row.start_date = start;
    row.test_date = start;
  }
  if (isValidISODate(end)) row.end_date = end;
  const updated = await api.entities.TestReminder.update(event.id, row);
  await writeReminders(event.id, start || dateOf(event.start_date || event.test_date), end || dateOf(event.end_date || event.test_date), config, description);
  return updated;
}

/** Add a marker to a package: it carries the status and value seen now. */
export async function addMarkerToPackage(event, { marker, status, result, config, description }) {
  await api.entities.RetestPackageItem.create({
    event_id: event.id,
    marker_id: marker.id,
    marker_name: marker.name || "",
    status: status || "",
    value: result?.value ?? null,
    unit: result?.unit ?? marker.unit ?? "",
    state: "ACTIVE"
  });
  if (description) await api.entities.TestReminder.update(event.id, { description });
  return true;
}

/** Take a marker out of a package. Cancelling the last one closes the package. */
export async function removeMarkerFromPackage(event, item) {
  await api.entities.RetestPackageItem.delete(item.id);
  const left = await api.entities.RetestPackageItem.filter({ event_id: event.id }, "created_date", 200).catch(() => []);
  if (!left.length) {
    await api.entities.TestReminder.delete(event.id).catch(() => null);
    return { closed: true };
  }
  return { closed: false, left };
}

/** Cancel a package: its event, its markers and its reminders all go together. */
export async function cancelRetestPackage(event) {
  // The event's own rows (marker links and reminder rows) cascade with it.
  await api.entities.TestReminder.delete(event.id);
  return { ok: true };
}

/** Mark a package's window as passed so the Calendar and Dashboard say "Overdue". */
export async function markOverduePackages(events, today) {
  const overdue = (events || []).filter(
    (e) => e.status !== "OVERDUE" && e.status !== "COMPLETED" && e.status !== "DISMISSED" && isValidISODate(e.end_date) && dateOf(e.end_date) < today
  );
  for (const event of overdue) {
    await api.entities.TestReminder.update(event.id, { status: "OVERDUE", status_label: "Overdue" }).catch(() => null);
  }
  return overdue.length;
}

/**
 * Bring stored package statuses in line with the computed Upcoming / Tested /
 * Missed status: a fully tested package is marked Completed and its pending
 * reminders are cancelled (also when results arrive late); a passed window
 * with pending markers is marked Overdue.
 */
export async function syncPackageStatuses(events, items, results, today) {
  const byEvent = new Map();
  for (const item of items || []) {
    if (!byEvent.has(item.event_id)) byEvent.set(item.event_id, []);
    byEvent.get(item.event_id).push(item);
  }
  for (const event of events || []) {
    if (event.status === "DISMISSED") continue;
    const info = packageScheduleStatus({ event, items: byEvent.get(event.id) || [], results, today });
    if (info.status === "TESTED" && event.status !== "COMPLETED") {
      await api.entities.TestReminder.update(event.id, { status: "COMPLETED", status_label: "Completed" }).catch(() => null);
      await api.entities.TestReminder.deleteMany({ parent_event_id: event.id, status: "UPCOMING" }).catch(() => null);
    } else if (info.status === "MISSED" && event.status !== "OVERDUE" && event.status !== "COMPLETED") {
      await api.entities.TestReminder.update(event.id, { status: "OVERDUE", status_label: "Overdue" }).catch(() => null);
    }
  }
}

/** Results since the oldest package was planned, enough to work out statuses. */
export async function loadResultsSince(events) {
  const dates = (events || []).map((e) => dateOf(e.created_date) || dateOf(e.start_date)).filter(isValidISODate).sort();
  if (!dates.length) return [];
  const rows = await api.entities.TestResult.filter({ test_date: { $gte: dates[0] } }, "-test_date", 2000).catch(() => []);
  return rows || [];
}

/** True when a package holds a marker the lab usually measures fasting. */
export function packageHoldsFastingTest(items, markers = []) {
  const byId = new Map((markers || []).map((m) => [m.id, m]));
  return packageNeedsFasting((items || []).map((item) => byId.get(item.marker_id)).filter(Boolean));
}

/** The day a package's window ends, for the Calendar's month dots. */
export function packageRange(event) {
  const start = isValidISODate(event?.start_date) ? event.start_date : dateOf(event?.test_date);
  const end = isValidISODate(event?.end_date) ? event.end_date : start;
  return { start, end };
}

/** Every day inside a window, for the Calendar's month dots. */
export function daysInWindow(start, end) {
  if (!isValidISODate(start)) return [];
  const last = isValidISODate(end) && end >= start ? end : start;
  const days = [start];
  let next = addDaysISO(start, 1);
  while (next && next <= last && days.length < 40) {
    days.push(next);
    next = addDaysISO(next, 1);
  }
  return days;
}
