import { describe, expect, it } from "vitest";
import { compareResultsChronologically, formatResultTime, markerSupportsContext, sameDayMeasurementsConflict, timeOfDayFromTime } from "@/lib/resultTime";

const result = (id: string, extra = {}) => ({ id, marker_id: "glucose", test_date: "2026-11-05", created_date: `2026-11-05T10:00:0${id === "a" ? 1 : 2}Z`, ...extra });
const t = (key: string) => key;

describe("same-day result times", () => {
  it("allows different exact times and different named periods", () => {
    expect(sameDayMeasurementsConflict(result("a", { test_time: "08:30" }), result("b", { test_time: "12:30" }))).toBe(false);
    expect(sameDayMeasurementsConflict(result("a", { time_of_day: "morning" }), result("b", { time_of_day: "evening" }))).toBe(false);
  });

  it("requires review for identical times or any unspecified time", () => {
    expect(sameDayMeasurementsConflict(result("a", { test_time: "08:30" }), result("b", { test_time: "08:30" }))).toBe(true);
    expect(sameDayMeasurementsConflict(result("a"), result("b", { test_time: "08:30" }))).toBe(true);
    expect(sameDayMeasurementsConflict(result("a", { time_of_day: "morning" }), result("b", { time_of_day: "morning" }))).toBe(true);
  });

  it("orders by date, sample time and saved order without guessing", () => {
    const morning = result("a", { test_time: "08:30" });
    const evening = result("b", { test_time: "18:30" });
    expect(compareResultsChronologically(morning, evening)).toBeLessThan(0);
    expect(timeOfDayFromTime("18:30")).toBe("evening");
  });

  it("offers context only for markers where it commonly matters", () => {
    expect(markerSupportsContext({ name: "Glucose", category: "Core" })).toBe(true);
    expect(markerSupportsContext({ name: "Triglycerides", category: "Lipids" })).toBe(true);
    expect(markerSupportsContext({ name: "Haemoglobin", category: "Core" })).toBe(false);
  });

  it("formats the local time without a timezone conversion", () => {
    expect(formatResultTime(result("a", { test_time: "08:30" }), t, "en")).toBe("08:30");
  });
});
