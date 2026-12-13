import { describe, expect, it } from "vitest";
import { duplicatePairs, existingDuplicateGroups } from "@/lib/duplicates";

const result = (id: string, marker_id = "marker-a", test_date = "2026-11-05", extra = {}) => ({ id, marker_id, test_date, ...extra });

describe("same marker and date measurement review", () => {
  it("detects collisions within a report and against saved results when times are missing", () => {
    const pairs = duplicatePairs([result("new-1"), result("new-2")], [result("saved-1")]);
    expect(pairs).toHaveLength(3);
  });

  it("allows different exact times or time-of-day choices without a warning", () => {
    expect(duplicatePairs([result("new", "marker-a", "2026-11-05", { test_time: "08:30" })], [result("saved", "marker-a", "2026-11-05", { test_time: "12:30" })])).toEqual([]);
    expect(duplicatePairs([result("new", "marker-a", "2026-11-05", { time_of_day: "morning" })], [result("saved", "marker-a", "2026-11-05", { time_of_day: "evening" })])).toEqual([]);
  });

  it("keeps white-cell absolute and percentage forms separate", () => {
    expect(duplicatePairs([result("new-abs", "absolute")], [result("saved-percent", "percent")])).toEqual([]);
  });

  it("uses the current report test date for extracted rows, even after it is edited", () => {
    expect(duplicatePairs([{ _row: 1, marker_id: "marker-a", test_date: "2026-11-01" }], [result("saved")], "2026-11-05")).toHaveLength(1);
  });

  it("finds existing conflicts without deleting them and ignores valid separate times", () => {
    const rows = [result("1"), result("2"), result("3", "marker-b"), result("4", "marker-c", "2026-11-05", { test_time: "08:00" }), result("5", "marker-c", "2026-11-05", { test_time: "18:00" })];
    expect(existingDuplicateGroups(rows)).toHaveLength(1);
    expect(rows).toHaveLength(5);
  });
});
