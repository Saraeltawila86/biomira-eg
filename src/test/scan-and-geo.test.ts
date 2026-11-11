import { describe, expect, it } from "vitest";
import { newMarkerFrom } from "@/lib/server/lab-extraction.server";
import { cleanCountry, firstPublicIp } from "@/lib/server/geo";

describe("tests found on a report but missing from the app's list", () => {
  it("become a new test with the report's own limits", () => {
    const m = newMarkerFrom(
      { marker_name: "Insulin (Fasting)", unit: "uU/mL", new_marker: { name: "Fasting Insulin", category: "Core", good_direction: "increase_bad" } },
      2.6,
      24.9,
    );
    expect(m).toMatchObject({ name: "Fasting Insulin", unit: "uU/mL", optimal_lower: 2.6, optimal_upper: 24.9, good_direction: "increase_bad" });
  });

  it("fall back to the printed name and the Core group when details are missing or invalid", () => {
    const m = newMarkerFrom({ marker_name: "Beta cell function", new_marker: { category: "Weird" } }, null, null);
    expect(m.name).toBe("Beta cell function");
    expect(m.category).toBe("Core");
    expect(m.good_direction).toBe("neutral");
  });
});

describe("country from the visitor's internet connection", () => {
  it("accepts real country codes only", () => {
    expect(cleanCountry("eg")).toBe("EG");
    expect(cleanCountry("XX")).toBeNull();
    expect(cleanCountry("")).toBeNull();
  });

  it("skips private network addresses and uses the first public one", () => {
    expect(firstPublicIp("10.0.0.2, 192.168.1.4, 41.33.10.20")).toBe("41.33.10.20");
    expect(firstPublicIp("127.0.0.1")).toBeNull();
  });
});
