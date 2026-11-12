import { describe, expect, it } from "vitest";
import {
  catalogueCounts, catalogueUnits, defaultRangeRow, linkResults, matchMarker, normalizeRangeInput, standardLimitsFor, standardLimitsForUnit,
} from "@/lib/catalogue";

const marker = (over: Record<string, unknown>) => ({
  catalogue_key: String(over["name"]).toLowerCase(), sex_specific: false, applies_to: "all", aliases: [], alt_units: [], ...over,
});

const glucose = marker({
  id: "glu", name: "Fasting Glucose", unit: "mg/dL", category: "Core", subcategory: "Metabolic (Glucose)",
  male_lower: 70, male_upper: 99, female_lower: 70, female_upper: 99, alt_units: ["mmol/L"],
  aliases: ["FBS", "Fasting blood sugar", "سكر الدم الصائم"],
});
const ferritin = marker({
  id: "fer", name: "Ferritin", unit: "ng/mL", category: "Nutrients", subcategory: "Iron Profile", sex_specific: true,
  male_lower: 30, male_upper: 400, female_lower: 15, female_upper: 150,
  default_male_lower: 30, default_male_upper: 400, default_female_lower: 15, default_female_upper: 150,
});
const psa = marker({
  id: "psa", name: "PSA (Total)", unit: "ng/mL", category: "Core", subcategory: "Other", sex_specific: true, applies_to: "male",
  male_upper: 4,
});
const ldl = marker({ id: "ldl", name: "LDL Cholesterol", unit: "mg/dL", category: "Lipids", male_upper: 100, female_upper: 100 });
// An old marker that isn't part of the catalogue (kept, shown, never counted).
const selenium = { id: "sel", name: "Selenium", unit: "ug/L", category: "Other", catalogue_key: null };
const all = [glucose, ferritin, psa, ldl, selenium];

describe("standard ranges by sex", () => {
  it("women get the female Ferritin range, men the male one", () => {
    expect(standardLimitsFor(ferritin, "female")).toMatchObject({ lower: 15, upper: 150 });
    expect(standardLimitsFor(ferritin, "male")).toMatchObject({ lower: 30, upper: 400 });
  });

  it("a sex-specific marker has no standard range until gender is known", () => {
    expect(standardLimitsFor(ferritin, null).reason).toBe("gender");
  });

  it("PSA has no standard range for women", () => {
    expect(standardLimitsFor(psa, "female").reason).toBe("notApplicable");
  });

  it("the standard range is only used when the result's unit is the catalogue unit", () => {
    expect(standardLimitsForUnit(glucose, "male", "mg/dL")).toMatchObject({ lower: 70, upper: 99 });
    expect(standardLimitsForUnit(glucose, "male", "mmol/L").reason).toBe("unit");
  });
});

describe("matching report names to the catalogue", () => {
  it("matches English and Arabic aliases to the canonical marker", () => {
    expect(matchMarker("FBS", all)?.id).toBe("glu");
    expect(matchMarker("سكر الدم الصائم", all)?.id).toBe("glu");
  });

  it("does not invent a marker for an unknown test", () => {
    expect(matchMarker("Insulin Sensitivity", all)).toBeNull();
  });
});

describe("counts come from the catalogue only", () => {
  const results = [
    { id: "r1", marker_name: "FBS", value: 120, unit: "mg/dL", test_date: "2026-01-01" },
    { id: "r2", marker_name: "Insulin Sensitivity", value: 3, unit: "", test_date: "2026-01-01", category: "Other" },
    { id: "r3", marker_id: "sel", marker_name: "Selenium", value: 90, unit: "ug/L", test_date: "2026-01-01" },
  ];
  const linked = linkResults(all, results);

  it("unknown tests appear under Other / Uncategorized", () => {
    expect((linked.customMarkers as Array<{ name: string; category: string }>).map((m) => [m.name, m.category])).toEqual([
      ["Insulin Sensitivity", "Other"],
      ["Selenium", "Other"],
    ]);
  });

  it("totals ignore uncategorized tests and old non-catalogue markers", () => {
    const counts = catalogueCounts(catalogueUnits(all), (u: { marker: { id: string } }) =>
      linked.latest.get(u.marker.id) ? "NEEDS_ATTENTION" : "NOT_TESTED"
    );
    expect(counts.overall.total).toBe(4);
    expect(counts.overall.tested).toBe(1);
    expect(counts.byCategory["Core"]).toMatchObject({ total: 2, tested: 1, outOfRange: 1 });
    expect(counts.byCategory["Lipids"]?.total).toBe(1);
  });
});

describe("editing standard ranges", () => {
  it("rejects a lower limit above the upper limit", () => {
    const res = normalizeRangeInput(glucose, { male_lower: 120, male_upper: 99 });
    expect(res.ok).toBe(false);
  });

  it("a non-sex-specific marker uses one range for everyone", () => {
    const res = normalizeRangeInput(glucose, { male_lower: 65, male_upper: 100, female_lower: 1, female_upper: 2 });
    expect(res.row).toMatchObject({ male_lower: 65, male_upper: 100, female_lower: 65, female_upper: 100, optimal_lower: 65 });
  });

  it("reset restores the original catalogue default", () => {
    const edited = { ...ferritin, female_lower: 20, female_upper: 200 };
    expect(defaultRangeRow(edited)).toMatchObject({ female_lower: 15, female_upper: 150, male_lower: 30, male_upper: 400 });
  });
});
