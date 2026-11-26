import { describe, expect, it } from "vitest";
import {
  RETEST_APP_DEFAULTS,
  addDaysISO,
  buildRetestPackages,
  daysBetweenISO,
  intervalWeeksFor,
  markerNeedsFasting,
  packageNeedsFasting,
  packageIsActive,
  retestChipState,
  retestConfigFromRow,
  retestSettingsByMarker,
  reminderDatesFor,
  scheduledByMarker,
  suggestRetestWindow,
  windowDaysFor
} from "@/lib/retest";

const config = retestConfigFromRow(null);

const marker = (over: Record<string, unknown> = {}) => ({
  id: "m1",
  name: "Vitamin D (25-OH)",
  category: "Nutrients",
  subcategory: "Vitamins",
  unit: "ng/mL",
  ...over
});

const item = (id: string, start: string, windowDays: number, status = "NEEDS_ATTENTION") => ({
  marker: marker({ id, name: id }),
  status,
  result: { value: 10, unit: "ng/mL", test_date: "2026-01-01" },
  suggestion: { start, end: addDaysISO(start, windowDays), windowDays, weeks: 4, overdue: false, status }
});

describe("retest config", () => {
  it("falls back to the app defaults when there is no row", () => {
    expect(retestConfigFromRow(null)).toEqual({
      intervalWeeksNeedsAttention: 4,
      intervalWeeksSlightlyOutside: 8,
      windowDays: 5,
      minimumWeeks: 2,
      groupingGapDays: 7,
      reminderFirstDayOffsetDays: 0,
      reminderBeforeLastDayOffsetDays: 1,
      reminderWeekBeforeOffsetDays: 7,
      reminderTime: "09:00"
    });
  });

  it("reads the edited values from the config row", () => {
    const row = {
      default_interval_weeks_needs_attention: 3,
      default_interval_weeks_slightly_outside: 6,
      default_window_days: 4,
      minimum_weeks: 1,
      grouping_gap_days: 10,
      reminder_first_day_offset_days: 2,
      reminder_before_last_day_offset_days: 3
    };
    const cfg = retestConfigFromRow(row);
    expect(cfg.intervalWeeksNeedsAttention).toBe(3);
    expect(cfg.intervalWeeksSlightlyOutside).toBe(6);
    expect(cfg.windowDays).toBe(4);
    expect(cfg.minimumWeeks).toBe(1);
    expect(cfg.groupingGapDays).toBe(10);
    expect(cfg.reminderFirstDayOffsetDays).toBe(2);
    expect(cfg.reminderBeforeLastDayOffsetDays).toBe(3);
  });
});

describe("retest intervals", () => {
  const settings = retestSettingsByMarker([
    {
      marker_id: "m1",
      interval_weeks_needs_attention: 8,
      interval_weeks_slightly_outside: 12,
      window_days: 5,
      default_interval_weeks_needs_attention: 8,
      default_interval_weeks_slightly_outside: 12,
      default_window_days: 5
    }
  ]);

  it("uses the marker's own entry for its status", () => {
    expect(intervalWeeksFor({ marker: marker(), status: "NEEDS_ATTENTION", config, settings })).toBe(8);
    expect(intervalWeeksFor({ marker: marker(), status: "SLIGHTLY_OUTSIDE", config, settings })).toBe(12);
  });

  it("uses the general default for a marker with no entry", () => {
    const other = marker({ id: "m2" });
    expect(intervalWeeksFor({ marker: other, status: "NEEDS_ATTENTION", config, settings })).toBe(
      RETEST_APP_DEFAULTS.intervalWeeksNeedsAttention
    );
    expect(intervalWeeksFor({ marker: other, status: "SLIGHTLY_OUTSIDE", config, settings })).toBe(
      RETEST_APP_DEFAULTS.intervalWeeksSlightlyOutside
    );
  });

  it("keeps the window length from the marker's entry", () => {
    expect(windowDaysFor({ marker: marker(), config, settings })).toBe(5);
    expect(windowDaysFor({ marker: marker({ id: "m2" }), config, settings })).toBe(RETEST_APP_DEFAULTS.windowDays);
  });

  it("flags an entry the admin changed", () => {
    const edited = retestSettingsByMarker([
      {
        marker_id: "m1",
        interval_weeks_needs_attention: 3,
        interval_weeks_slightly_outside: 12,
        window_days: 5,
        default_interval_weeks_needs_attention: 8,
        default_interval_weeks_slightly_outside: 12,
        default_window_days: 5
      }
    ]);
    expect(edited.get("m1")?.edited).toBe(true);
    expect(settings.get("m1")?.edited).toBe(false);
  });
});

describe("suggested window", () => {
  it("is the last result plus the interval, and ends windowDays later", () => {
    const s = suggestRetestWindow({ marker: marker(), status: "NEEDS_ATTENTION", latestDate: "2026-01-01", config, today: "2026-01-05" });
    expect(s.start).toBe("2026-01-29");
    expect(s.end).toBe("2026-02-03");
    expect(daysBetweenISO(s.start, s.end)).toBe(5);
    expect(s.overdue).toBe(false);
  });

  it("matches the printed example: 5 days, from 10 Nov to 15 Nov", () => {
    const s = suggestRetestWindow({ marker: marker(), status: "NEEDS_ATTENTION", latestDate: "2025-10-13", config, today: "2025-11-01" });
    expect(s.start).toBe("2025-11-10");
    expect(s.end).toBe("2025-11-15");
    expect(daysBetweenISO(s.start, s.end)).toBe(5);
  });

  it("never suggests sooner than the minimum interval after the last result", () => {
    const tight = retestConfigFromRow({
      default_interval_weeks_needs_attention: 1,
      default_interval_weeks_slightly_outside: 1,
      minimum_weeks: 2
    });
    const s = suggestRetestWindow({ marker: marker(), status: "NEEDS_ATTENTION", latestDate: "2026-01-01", config: tight, today: "2026-01-02" });
    expect(s.start).toBe("2026-01-15");
    expect(s.weeks).toBe(1);
  });

  it("moves a start already in the past to tomorrow and calls it due", () => {
    const s = suggestRetestWindow({ marker: marker(), status: "NEEDS_ATTENTION", latestDate: "2025-01-01", config, today: "2026-01-05" });
    expect(s.overdue).toBe(true);
    expect(s.start).toBe("2026-01-06");
    expect(s.end).toBe("2026-01-11");
  });

  it("keeps a window that starts today", () => {
    const s = suggestRetestWindow({ marker: marker(), status: "NEEDS_ATTENTION", latestDate: "2025-12-08", config, today: "2026-01-05" });
    expect(s.start).toBe("2026-01-05");
    expect(s.overdue).toBe(false);
  });
});

describe("packages", () => {
  it("groups starts within the gap into one visit, starting on the latest start", () => {
    const packages = buildRetestPackages([item("a", "2026-02-10", 5), item("b", "2026-02-14", 5)], config);
    expect(packages).toHaveLength(1);
    const [first] = packages;
    expect(first?.start).toBe("2026-02-14");
    expect(first?.end).toBe("2026-02-19");
    expect(first?.items.map((i: any) => i.marker.id)).toEqual(["a", "b"]);
  });

  it("splits starts further apart than the gap", () => {
    const packages = buildRetestPackages([item("a", "2026-02-10", 5), item("b", "2026-02-18", 5)], config);
    expect(packages.map((p) => p.start)).toEqual(["2026-02-10", "2026-02-18"]);
    expect(packages[0]?.items.map((i: any) => i.marker.id)).toEqual(["a"]);
  });

  it("takes the longest window in the group", () => {
    const packages = buildRetestPackages([item("a", "2026-02-10", 5), item("b", "2026-02-12", 12)], config);
    expect(packages[0]?.windowDays).toBe(12);
    expect(packages[0]?.start).toBe("2026-02-12");
    expect(packages[0]?.end).toBe("2026-02-24");
  });

  it("lists packages in date order", () => {
    const packages = buildRetestPackages([item("late", "2026-04-01", 5), item("early", "2026-02-01", 5), item("middle", "2026-03-01", 5)], config);
    expect(packages.map((p) => p.start)).toEqual(["2026-02-01", "2026-03-01", "2026-04-01"]);
    expect(packages.map((p) => p.order)).toEqual([1, 2, 3]);
  });
});

describe("fasting note", () => {
  it("is shown for glucose, insulin, HbA1c and any lipid", () => {
    expect(markerNeedsFasting(marker({ name: "Fasting Glucose", category: "Core" }))).toBe(true);
    expect(markerNeedsFasting(marker({ name: "Fasting Insulin", category: "Core" }))).toBe(true);
    expect(markerNeedsFasting(marker({ name: "HbA1c", category: "Core" }))).toBe(true);
    expect(markerNeedsFasting(marker({ name: "LDL Cholesterol", category: "Lipids" }))).toBe(true);
    expect(markerNeedsFasting(marker({ name: "TSH", category: "Core" }))).toBe(false);
    expect(packageNeedsFasting([marker({ name: "TSH" }), marker({ name: "Vitamin D (25-OH)" })])).toBe(false);
    expect(packageNeedsFasting([marker({ name: "TSH" }), marker({ name: "Triglycerides", category: "Lipids" })])).toBe(true);
  });
});

describe("planning state", () => {
  it("says planned, due or overdue from the window", () => {
    expect(retestChipState({ start: "2026-02-10", end: "2026-02-15", today: "2026-02-01" })).toBe("planned");
    expect(retestChipState({ start: "2026-02-10", end: "2026-02-15", today: "2026-02-12" })).toBe("due");
    expect(retestChipState({ start: "2026-02-10", end: "2026-02-15", today: "2026-02-16" })).toBe("overdue");
    expect(retestChipState({ start: "", end: "", today: "2026-02-16" })).toBe("none");
  });

  it("keeps an active package out of the sheet, and an overdue one selectable", () => {
    expect(packageIsActive({ status: "UPCOMING", start_date: "2026-02-10", end_date: "2026-02-15" }, "2026-02-01")).toBe(true);
    expect(packageIsActive({ status: "UPCOMING", start_date: "2026-02-10", end_date: "2026-02-15" }, "2026-02-20")).toBe(false);
    expect(packageIsActive({ status: "COMPLETED", start_date: "2026-02-10", end_date: "2026-02-15" }, "2026-02-01")).toBe(false);
  });

  it("marks a marker scheduled with its window, and only while active", () => {
    const event = { id: "e1", status: "UPCOMING", start_date: "2026-02-10", end_date: "2026-02-15" };
    const items = [{ event_id: "e1", marker_id: "m1", state: "ACTIVE" }];
    const scheduled = scheduledByMarker([event], items, "2026-02-01");
    expect(scheduled.get("m1")?.start).toBe("2026-02-10");
    expect(scheduled.get("m1")?.end).toBe("2026-02-15");
    expect(scheduledByMarker([event], items, "2026-03-01").has("m1")).toBe(false);
    expect(scheduledByMarker([event], [{ event_id: "e1", marker_id: "m1", state: "DONE" }], "2026-02-01").has("m1")).toBe(false);
  });

  it("reminds on the first day and the day before the last, skipping dates already past", () => {
    const dates = reminderDatesFor({ start: "2026-02-10", end: "2026-02-15", config, today: "2026-02-01" });
    expect(dates).toEqual(["2026-02-10", "2026-02-14"]);
    expect(reminderDatesFor({ start: "2026-02-10", end: "2026-02-15", config, today: "2026-02-12" })).toEqual(["2026-02-14"]);
  });
});
