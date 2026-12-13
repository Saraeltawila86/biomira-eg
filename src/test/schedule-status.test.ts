import { describe, expect, it } from "vitest";
import {
  monthLoadRange,
  packageScheduleStatus,
  reportsByDate,
  singleScheduleStatus,
  swipeMonthStep,
  weekBeforeReminderDate
} from "@/lib/scheduleStatus";
import { reminderDatesFor, retestConfigFromRow } from "@/lib/retest";

const event: any = { id: "e1", created_date: "2026-11-01T10:00:00Z", start_date: "2026-11-10", end_date: "2026-11-15" };
const items: any[] = [
  { id: "i1", marker_id: "m1", marker_name: "LDL", state: "ACTIVE" },
  { id: "i2", marker_id: "m2", marker_name: "HDL", state: "ACTIVE" }
];

describe("scheduled test status", () => {
  it("is Upcoming before the end date with markers pending", () => {
    expect(packageScheduleStatus({ event, items, results: [] as any[], today: "2026-11-15" }).status).toBe("UPCOMING");
  });
  it("is Missed the day after the end date", () => {
    expect(packageScheduleStatus({ event, items, results: [] as any[], today: "2026-11-16" }).status).toBe("MISSED");
  });
  it("is Tested only when every marker has a result on/after creation", () => {
    const results: any[] = [
      { marker_id: "m1", test_date: "2026-11-12" },
      { marker_id: "m2", test_date: "2026-11-02" }
    ];
    expect(packageScheduleStatus({ event, items, results, today: "2026-11-12" }).status).toBe("TESTED");
  });
  it("ignores results older than the package and reports partial progress", () => {
    const results: any[] = [
      { marker_id: "m1", test_date: "2026-11-12" },
      { marker_id: "m2", test_date: "2026-10-20" }
    ];
    const info = packageScheduleStatus({ event, items, results, today: "2026-11-20" });
    expect(info.status).toBe("MISSED");
    expect(info.partial).toBe(true);
    expect([info.done, info.total]).toEqual([1, 2]);
  });
  it("turns a missed package Tested after late results", () => {
    const results: any[] = [
      { marker_id: "m1", test_date: "2026-11-25" },
      { marker_id: "m2", test_date: "2026-11-25" }
    ];
    expect(packageScheduleStatus({ event, items, results, today: "2026-11-26" }).status).toBe("TESTED");
  });
  it("single scheduled test is Missed after its day", () => {
    const reminder: any = { marker_name: "Iron", test_date: "2026-11-10", created_date: "2026-11-01" };
    expect(singleScheduleStatus({ reminder, results: [] as any[], today: "2026-11-11" }).status).toBe("MISSED");
  });
});

describe("1-week reminder", () => {
  it("is 7 days before the start", () => {
    expect(weekBeforeReminderDate({ start: "2026-12-10", offset: 7, today: "2026-11-26" })).toBe("2026-12-03");
  });
  it("is skipped when the start is less than 7 days away", () => {
    expect(weekBeforeReminderDate({ start: "2026-11-30", offset: 7, today: "2026-11-26" })).toBe("");
  });
  it("defaults to 7 days and 09:00 in the config", () => {
    const cfg = retestConfigFromRow(null);
    expect(cfg.reminderWeekBeforeOffsetDays).toBe(7);
    expect(cfg.reminderTime).toBe("09:00");
  });
  it("keeps the first-day and day-before-last reminders", () => {
    expect(reminderDatesFor({ start: "2026-12-10", end: "2026-12-15", config: retestConfigFromRow(null), today: "2026-11-26" }))
      .toEqual(["2026-12-10", "2026-12-14"]);
  });
});

describe("month grid", () => {
  it("swipe left is next month in English and previous in Arabic", () => {
    expect(swipeMonthStep(-80, 5)).toBe(1);
    expect(swipeMonthStep(80, 5)).toBe(-1);
    expect(swipeMonthStep(-80, 5, { rtl: true })).toBe(-1);
  });
  it("ignores mostly vertical or short gestures", () => {
    expect(swipeMonthStep(-60, 70)).toBe(0);
    expect(swipeMonthStep(-30, 0)).toBe(0);
  });
  it("puts report dots on the test date and groups by source", () => {
    const map = reportsByDate([
      { id: "a", test_date: "2025-03-04", test_time: "08:30", source: "OCR_UPLOAD", attachment_url: "f1" },
      { id: "b", test_date: "2025-03-04", source: "OCR_UPLOAD", attachment_url: "f1" },
      { id: "c", test_date: "2025-03-04", source: "MANUAL" }
    ]);
    expect(map.get("2025-03-04")?.map((r) => [r.source, r.count])).toEqual([["upload", 2], ["manual", 1]]);
    expect(map.get("2025-03-04")?.[0]?.times[0]?.test_time).toBe("08:30");
  });
  it("loads the visible month plus neighbours", () => {
    expect(monthLoadRange(2026, 0)).toEqual({ from: "2025-12-01", to: "2026-02-28" });
  });
});
