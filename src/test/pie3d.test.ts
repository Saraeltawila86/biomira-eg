import { describe, expect, it } from "vitest";
import { buildPieSlices, layoutPieLabels, roundedPercentages, slicePaths } from "../lib/pie3d";

const entries = [
  { key: "A", label: "A", value: 35 },
  { key: "B", label: "B", value: 15 },
  { key: "C", label: "C", value: 12 },
  { key: "D", label: "D", value: 25 },
  { key: "E", label: "E", value: 13 },
];

describe("3D pie data", () => {
  it("uses live values for angles and percentages and makes the largest slice teal", () => {
    const slices = buildPieSlices(entries);
    expect(slices[0].key).toBe("A");
    expect(slices[0].color).toBe("var(--chart-pie-teal)");
    expect(slices[0].largest).toBe(true);
    expect(slices[0].percentage).toBe(35);
    expect(slices[0].endAngle - slices[0].startAngle).toBeCloseTo(Math.PI * 2 * 0.35);
    expect(slices.reduce((sum: number, slice: { percentage: number }) => sum + slice.percentage, 0)).toBe(100);
  });

  it("keeps status colors tied to their categories, not slice size", () => {
    const slices = buildPieSlices([
      { key: "OPTIMAL", label: "Normal", value: 2, color: "var(--chart-status-optimal)" },
      { key: "NEEDS_ATTENTION", label: "Needs Attention", value: 8, color: "var(--chart-status-needs-attention)" },
    ]);
    expect(slices[0].key).toBe("NEEDS_ATTENTION");
    expect(slices[0].color).toBe("var(--chart-status-needs-attention)");
    expect(slices[1].color).toBe("var(--chart-status-optimal)");
  });

  it("rounds awkward live percentages to exactly 100", () => {
    expect(roundedPercentages([1, 1, 1])).toEqual([34, 33, 33]);
  });

  it("gives more than five categories distinct colors", () => {
    const slices = buildPieSlices(Array.from({ length: 9 }, (_, i) => ({ key: `${i}`, label: `${i}`, value: 9 - i })));
    expect(new Set(slices.map((slice: { color: string }) => slice.color)).size).toBe(9);
  });

  it("spaces small-slice labels so they cannot overlap", () => {
    const slices = buildPieSlices(Array.from({ length: 8 }, (_, i) => ({ key: `${i}`, label: `${i}`, value: 1 })));
    const labels = layoutPieLabels(slices, { cy: 164, ry: 61, minY: 48, maxY: 340, gap: 70 });
    for (const side of ["left", "right"]) {
      const ys = [...labels.values()].filter(label => label.side === side).map(label => label.y).sort((a, b) => a - b);
      ys.forEach((y, index) => {
        if (index) expect(y - ys[index - 1]).toBeGreaterThanOrEqual(70);
      });
    }
  });

  it("builds separate outer and radial faces for each wedge block", () => {
    const [slice] = buildPieSlices([{ key: "A", label: "A", value: 35 }, { key: "B", label: "B", value: 65 }]);
    const paths = slicePaths(slice, { cx: 200, cy: 150, rx: 100, ry: 60, depth: 24 });
    expect(paths.startWall).toContain("150 L");
    expect(paths.endWall).toContain("174");
    expect(paths.bottomEdge).toContain("A 100 60");
  });

  it("handles an empty data set and a single full pie", () => {
    expect(buildPieSlices([{ key: "A", label: "A", value: 0 }])).toEqual([]);
    const [slice] = buildPieSlices([{ key: "A", label: "A", value: 10 }]);
    const paths = slicePaths(slice, { cx: 200, cy: 150, rx: 100, ry: 60, depth: 20 });
    expect(paths.full).toBe(true);
    expect(paths.top).toContain("A 100 60");
  });
});
