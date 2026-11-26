import { describe, it, expect } from "vitest";
import { isExemptPath } from "@/components/SubscriptionGate";
describe("expired trial lock", () => {
  it("locks app screens", () => {
    for (const p of ["/", "/markers", "/history", "/reports", "/calendar", "/ai-insights", "/settings", "/marker/1", "/add/scan"]) expect(isExemptPath(p)).toBe(false);
  });
  it("keeps plans and legal pages open", () => {
    for (const p of ["/subscription-plans", "/terms", "/privacy", "/login"]) expect(isExemptPath(p)).toBe(true);
  });
});
