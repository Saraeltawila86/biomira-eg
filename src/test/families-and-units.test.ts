import { describe, expect, it } from "vitest";
import {
  catalogueCounts,
  catalogueUnits,
  convertToCatalogueUnit,
  countingResultFor,
  formlessName,
  groupByCategory,
  unitIsCellCount,
  unitIsPercent,
  unitLabel,
  unitStatus,
  unitsMatch
} from "@/lib/catalogue";
import { calculateStatusFromLimits } from "@/lib/referenceRange";

// One cell type printed twice (absolute count and percentage) plus a plain marker.
const abs = {
  id: "neut-abs", name: "Neutrophils (Absolute)", catalogue_key: "neutrophils_abs",
  category: "Core", subcategory: "Blood Count (CBC)", group_key: "White Cell Differential",
  family_key: "neutrophils", marker_form: "absolute", unit: "x10^9/L",
  optimal_lower: 2, optimal_upper: 7, display_order: 10
};
const pct = {
  id: "neut-pct", name: "Neutrophils (%)", catalogue_key: "neutrophils",
  category: "Core", subcategory: "Blood Count (CBC)", group_key: "White Cell Differential",
  family_key: "neutrophils", marker_form: "percent", unit: "%",
  optimal_lower: 40, optimal_upper: 70, display_order: 11
};
const wbc = {
  id: "wbc", name: "White Blood Cells", catalogue_key: "wbc",
  category: "Core", subcategory: "Blood Count (CBC)", unit: "x10^9/L",
  optimal_lower: 4, optimal_upper: 10, display_order: 8
};
const markers = [abs, pct, wbc];

const result = (over: Record<string, unknown>) => ({ status: "OPTIMAL", unit: "", test_date: "2026-01-01", ...over });

const familyOf = (list = markers) => catalogueUnits(list).find((u: any) => u.kind === "family");

describe("marker families", () => {
  it("counts one cell type once, whatever forms it has", () => {
    const units = catalogueUnits(markers);
    expect(units).toHaveLength(2);
    expect(unitLabel(familyOf(), "en")).toBe("Neutrophils");
    const counts = catalogueCounts(units, () => "NOT_TESTED");
    expect(counts.overall.total).toBe(2);
    expect(counts.byCategory["Core"]?.total).toBe(2);
  });

  it("counts a family by its newest result", () => {
    const history = new Map([
      ["neut-abs", [result({ id: "a1", value: 4.38, unit: "x10^9/L", test_date: "2026-02-01" })]],
      ["neut-pct", [result({ id: "p1", value: 62, unit: "%", test_date: "2026-01-01" })]]
    ]);
    expect(countingResultFor(familyOf(), history)?.marker.id).toBe("neut-abs");
  });

  it("lets the absolute count win when both come from the same report", () => {
    const history = new Map([
      ["neut-abs", [result({ id: "a1", value: 4.38, unit: "x10^9/L", test_date: "2026-01-01" })]],
      ["neut-pct", [result({ id: "p1", value: 62, unit: "%", test_date: "2026-01-01" })]]
    ]);
    expect(countingResultFor(familyOf(), history)?.marker.id).toBe("neut-abs");
  });

  it("uses the later confirmed time across family forms on the same day", () => {
    const history = new Map([
      ["neut-abs", [result({ id: "a1", value: 4.38, unit: "x10^9/L", test_time: "08:30" })]],
      ["neut-pct", [result({ id: "p1", value: 62, unit: "%", test_time: "18:30" })]]
    ]);
    expect(countingResultFor(familyOf(), history)?.marker.id).toBe("neut-pct");
  });

  it("still counts a family that only has a percentage", () => {
    const history = new Map([["neut-pct", [result({ id: "p1", value: 62, unit: "%", test_date: "2026-01-01" })]]]);
    expect(unitStatus(familyOf(), history)).toBe("OPTIMAL");
  });

  it("drops the form ending from the family name", () => {
    expect(formlessName("Neutrophils (Absolute)")).toBe("Neutrophils");
    expect(formlessName("Neutrophils (%)")).toBe("Neutrophils");
    expect(formlessName("Neutrophils (مطلقة)")).toBe("Neutrophils");
  });
});

describe("printed units", () => {
  it("turns a raw count per microlitre into the catalogue cell-count unit", () => {
    expect(convertToCatalogueUnit(4380, "/cmm", "x10^9/L")).toMatchObject({
      value: 4.38, unit: "x10^9/L", printedValue: 4380, printedUnit: "/cmm"
    });
    expect(convertToCatalogueUnit(6500, "cells/uL", "x10^9/L")).toMatchObject({ value: 6.5 });
  });

  it("folds the thousand-per-litre spellings to one unit", () => {
    expect(unitsMatch("10^3/uL", "x10^9/L")).toBe(true);
    expect(unitsMatch("Thousands/cmm", "x10^9/L")).toBe(true);
    expect(convertToCatalogueUnit(2.5, "Thousands/cmm", "x10^9/L")).toMatchObject({ value: 2.5, factor: 1 });
  });

  it("never converts a unit it does not know", () => {
    expect(convertToCatalogueUnit(5, "weird/units", "x10^9/L")).toBeNull();
    expect(unitsMatch("weird/units", "x10^9/L")).toBe(false);
  });

  it("tells a percentage from a cell count", () => {
    expect(unitIsPercent("%")).toBe(true);
    expect(unitIsPercent("pct")).toBe(true);
    expect(unitIsPercent("x10^9/L")).toBe(false);
    expect(unitIsCellCount("x10^9/L")).toBe(true);
    expect(unitIsCellCount("/cmm")).toBe(true);
    expect(unitIsCellCount("%")).toBe(false);
  });
});

describe("a lower limit of zero", () => {
  it("means there is no lower limit", () => {
    expect(calculateStatusFromLimits(0, 0, 1)).toBe("OPTIMAL");
    expect(calculateStatusFromLimits(0.05, 0, 1)).toBe("OPTIMAL");
  });

  it("still flags a value above the upper limit", () => {
    expect(calculateStatusFromLimits(2, 0, 1)).toBe("NEEDS_ATTENTION");
  });
});

describe("the third grouping level", () => {
  it("puts the differential in its own group inside Blood Count (CBC)", () => {
    const groups = groupByCategory(markers, (m: any) => ({
      category: m.category, subcategory: m.subcategory, group: m.group_key
    }));
    const sub = (groups[0]?.subcategories ?? [])[0];
    expect(sub?.key).toBe("Blood Count (CBC)");
    expect(sub?.groups.map((g: any) => g.key)).toEqual([null, "White Cell Differential"]);
    expect(sub?.groups[1]?.items.map((m: any) => m.id)).toEqual(["neut-abs", "neut-pct"]);
  });
});
