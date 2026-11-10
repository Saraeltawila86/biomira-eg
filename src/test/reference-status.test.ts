import { describe, expect, it } from "vitest";

import { calculateStatusFromLimits } from "@/lib/referenceRange";

// Status bands shown in the app: inside the range is normal, up to 25% past
// the nearest limit is "slightly outside", more than 25% needs attention.
describe("lab result status", () => {
  it("treats a value inside the reference range as normal", () => {
    expect(calculateStatusFromLimits(13.4, 12, 16)).toBe("OPTIMAL");
  });

  it("treats a value up to 25% above the upper limit as slightly outside", () => {
    expect(calculateStatusFromLimits(118, null, 100)).toBe("SLIGHTLY_OUTSIDE");
    expect(calculateStatusFromLimits(125, null, 100)).toBe("SLIGHTLY_OUTSIDE");
  });

  it("flags a value more than 25% above the upper limit", () => {
    expect(calculateStatusFromLimits(130, null, 100)).toBe("NEEDS_ATTENTION");
  });

  it("flags a value more than 25% below the lower limit", () => {
    expect(calculateStatusFromLimits(22, 30, 100)).toBe("NEEDS_ATTENTION");
  });
});
