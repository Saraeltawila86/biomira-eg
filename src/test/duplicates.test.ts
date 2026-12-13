import { describe, expect, it } from "vitest";
import { duplicatePairs, existingDuplicateGroups } from "@/lib/duplicates";

const result = (id: string, marker_id = "marker-a", test_date = "2026-11-05", extra = {}) => ({ id, marker_id, test_date, ...extra });

describe("same marker and date duplicates", () => {
  it("detects collisions within a report and against saved results", () => {
    const pairs = duplicatePairs([result("new-1"), result("new-2")], [result("saved-1")]);
    expect(pairs).toHaveLength(3);
  });

  it("keeps white-cell absolute and percentage forms separate", () => {
    expect(duplicatePairs([result("new-abs", "absolute")], [result("saved-percent", "percent")])).toEqual([]);
  });

  it("uses the current report test date for extracted rows, even after it is edited", () => {
    expect(duplicatePairs([{ _row: 1, marker_id: "marker-a", test_date: "2026-11-01" }], [result("saved")], "2026-11-05")).toHaveLength(1);
  });

  it("finds existing duplicate groups without deleting them", () => {
    const rows = [result("1"), result("2"), result("3", "marker-b")];
    expect(existingDuplicateGroups(rows)).toHaveLength(1);
    expect(rows).toHaveLength(3);
  });
});
