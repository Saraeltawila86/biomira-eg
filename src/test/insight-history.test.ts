import { describe, expect, it } from "vitest";
import { markerHistoryAnalysis } from "@/lib/insightsAnalysis";

const marker = { id: "hb", name: "Haemoglobin", name_ar: "الهيموغلوبين", unit: "g/dL", optimal_lower: 12, optimal_upper: 16 };
const rows = [
  { id: "1", test_date: "2026-01-01", value: 10, unit: "g/dL", lower_limit: 12, upper_limit: 16 },
  { id: "2", test_date: "2026-02-01", value: 11, unit: "g/dL", lower_limit: 12, upper_limit: 16 },
  { id: "3", test_date: "2026-05-01", value: 14, unit: "g/dL", lower_limit: 12, upper_limit: 16 },
];

describe("app-computed insight history", () => {
  it("uses all results for extrema, change, speed, status changes and best/worst", () => {
    const summary = markerHistoryAnalysis(marker, rows)!;
    expect(summary.resultCount).toBe(3);
    expect(summary.direction).toBe("rising");
    expect(summary.change).toBe(4);
    expect(summary.highest).toEqual({ date: "2026-05-01", value: 14 });
    expect(summary.lowest).toEqual({ date: "2026-01-01", value: 10 });
    expect(summary.changePer30Days).toBeCloseTo(1);
    expect(summary.statusChanges).toHaveLength(1);
    expect(summary.latestIsBestSoFar).toBe(true);
    expect(summary.latestIsWorstSoFar).toBe(false);
  });

  it("keeps separate same-day measurements and their time/context in computed history", () => {
    const summary = markerHistoryAnalysis(marker, [
      { ...rows[2], id: "day-a", test_time: "08:30", context_tag: "fasting" },
      { ...rows[2], id: "day-b", value: 15, test_time: "18:30", context_tag: "after_meal" },
    ])!;
    expect(summary.resultCount).toBe(2);
    expect(summary.withinDayVariation).toHaveLength(1);
    expect(summary.withinDayVariation[0]!.observedRange).toBe(1);
    expect(summary.latest.testTime).toBe("18:30");
  });

  it("reports an observed outside-range run without claiming continuous proof", () => {
    const summary = markerHistoryAnalysis(marker, rows.slice(0, 2))!;
    expect(summary.outsideSince).toBe("2026-01-01");
    expect(summary.outsideObservedDays).toBe(31);
    expect(summary.latestIsWorstSoFar).toBe(false);
  });
});
