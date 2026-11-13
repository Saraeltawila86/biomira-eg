import { describe, expect, it } from "vitest";
import { referenceChartBand, referenceChartDomain } from "@/lib/chartReference";

describe("marker chart normal area", () => {
  it("shades triglycerides below the maximum of 150, never above it", () => {
    const domain = referenceChartDomain([{ value: 200, refLow: null, refHigh: 150 }]);
    expect(referenceChartBand(null, 150, domain)).toEqual([0, 150]);
    expect(domain[1]).toBeGreaterThan(200);
  });
  it("shades minimum-only markers above their lower limit", () => {
    const domain = referenceChartDomain([{ value: 30, refLow: 40, refHigh: null }]);
    expect(referenceChartBand(40, null, domain)).toEqual([40, domain[1]]);
    expect(domain[1]).toBeGreaterThan(40);
  });
  it("shades two-sided markers only between the reference limits", () => {
    expect(referenceChartBand(12, 16, [10, 20])).toEqual([12, 16]);
  });
  it("does not invent a normal area for missing or inverted limits", () => {
    expect(referenceChartBand(null, null, [0, 200])).toBeNull();
    expect(referenceChartBand(160, 150, [0, 200])).toBeNull();
  });
  it("keeps a maximum of zero and changing historical limits explicit", () => {
    expect(referenceChartBand(null, 0, [-10, 10])).toEqual([-10, 0]);
    const domain = referenceChartDomain([{ value: 180, refLow: null, refHigh: 150 }, { value: 120, refLow: null, refHigh: 100 }]);
    expect(referenceChartBand(null, 100, domain)).toEqual([0, 100]);
    expect(referenceChartBand(null, 150, domain)).toEqual([0, 150]);
  });
});