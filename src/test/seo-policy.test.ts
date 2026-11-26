import { describe, expect, it } from "vitest";
import { CANONICAL_ORIGIN, INDEXABLE_PATHS, searchPolicy } from "../lib/seo";

describe("public search policy", () => {
  it("includes only the homepage and public terms", () => {
    expect(INDEXABLE_PATHS).toEqual(["/", "/terms", "/privacy"]);
  });

  it("uses the requested HTTPS apex canonical domain", () => {
    expect(CANONICAL_ORIGIN).toBe("https://biomira-eg.com");
    expect(searchPolicy("/terms").links).toEqual([
      { rel: "canonical", href: "https://biomira-eg.com/terms" },
    ]);
  });

  it.each([undefined, "/login", "/register", "/admin", "/admin/retest", "/history", "/reports", "/subscription-plans", "/welcome", "/marker/123"])(
    "excludes non-public or duplicate page %s", (path) => {
      expect(searchPolicy(path).meta).toContainEqual({ name: "robots", content: "noindex, follow" });
      expect(searchPolicy(path).links).toEqual([]);
    },
  );
});