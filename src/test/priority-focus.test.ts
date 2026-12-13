import { describe, expect, it } from "vitest";
import { priorityDeviation, sortPriorityMarkers } from "@/lib/priorityFocus";

const item = (name: string, status: string, value: number, lower_limit: number | null, upper_limit: number | null) => ({
  marker: { id: name, name },
  result: { value, lower_limit, upper_limit },
  status,
});

describe("Priority Focus ordering", () => {
  it("puts every Needs attention marker before every Slightly outside marker", () => {
    const sorted = sortPriorityMarkers([
      item("Slight", "SLIGHTLY_OUTSIDE", 200, null, 100),
      item("Attention", "NEEDS_ATTENTION", 130, null, 100),
    ]);
    expect(sorted.map((entry) => entry.marker.name)).toEqual(["Attention", "Slight"]);
  });

  it("sorts each status by the largest proportional deviation, then marker name", () => {
    const sorted = sortPriorityMarkers([
      item("Beta", "NEEDS_ATTENTION", 150, null, 100),
      item("Alpha", "NEEDS_ATTENTION", 150, null, 100),
      item("Largest", "NEEDS_ATTENTION", 200, null, 100),
      item("Small", "SLIGHTLY_OUTSIDE", 110, null, 100),
    ]);
    expect(sorted.map((entry) => entry.marker.name)).toEqual(["Largest", "Alpha", "Beta", "Small"]);
  });

  it("uses the lower limit when a result is below it", () => {
    expect(priorityDeviation({ value: 8, lower_limit: 10, upper_limit: 12 }, null)).toBeCloseTo(0.2);
  });
});
