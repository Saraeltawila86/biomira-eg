import { describe, expect, it } from "vitest";
import { chartTimeDomain, chartTimestamp, filterChartRange, medianDateGap, timeSegmentStyles, withTimeSegments } from "@/lib/chartTime";

const point = (date: string, value: number) => ({ timestamp: chartTimestamp(date)!, value });

describe("time-scaled marker charts", () => {
  it("spaces January, March and November by their real dates", () => {
    const points = [point("2026-01-01", 1), point("2026-03-01", 2), point("2026-11-01", 3)];
    const firstGap = points[1]!.timestamp - points[0]!.timestamp;
    const secondGap = points[2]!.timestamp - points[1]!.timestamp;
    expect(secondGap).toBeGreaterThan(firstGap * 4);
  });

  it("dashes gaps over six months or three times the median gap", () => {
    const points = [point("2026-01-01", 1), point("2026-01-08", 2), point("2026-01-15", 3), point("2026-11-01", 4)];
    expect(timeSegmentStyles(points).map((segment: { dashed: boolean }) => segment.dashed)).toEqual([false, false, true]);
    expect(withTimeSegments(points)[3]?.segment2Dashed).toBe(true);
  });

  it("filters 3M, 6M and 1Y from the latest result and defaults to All", () => {
    const points = [point("2025-01-01", 1), point("2026-01-01", 2), point("2026-11-01", 3)];
    expect(filterChartRange(points, "All")).toHaveLength(3);
    expect(filterChartRange(points, "3M")).toHaveLength(1);
    expect(filterChartRange(points, "1Y")).toHaveLength(2);
  });

  it("keeps date-only values on their calendar day and pads a single-point domain", () => {
    const timestamp = chartTimestamp("2026-11-05");
    expect(new Date(timestamp!).getDate()).toBe(5);
    const domain = chartTimeDomain([point("2026-11-05", 12.5)]);
    expect(domain[0]).toBeLessThan(timestamp!);
    expect(domain[1]).toBeGreaterThan(timestamp!);
  });

  it("uses the median of actual positive gaps", () => {
    const points = [point("2026-01-01", 1), point("2026-01-08", 2), point("2026-01-22", 3)];
    expect(medianDateGap(points)).toBe(10.5 * 86400000);
  });
});
