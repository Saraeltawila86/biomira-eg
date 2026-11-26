import { describe, expect, it } from "vitest";
import { PLANS } from "@/lib/appConfig";

describe("approved subscription allowances", () => {
  it("allocates 25 MB and 10 AI calls to the free trial", () => {
    expect(PLANS.trial).toMatchObject({ storageMB: 25, aiCalls: 10 });
  });
  it("allocates 100 MB and 60 AI calls to the $5 two-year plan", () => {
    expect(PLANS.plan_2y).toMatchObject({ usd: 5, storageMB: 100, aiCalls: 60 });
  });
  it("allocates 250 MB and 150 AI calls to the $10 five-year plan", () => {
    expect(PLANS.plan_5y).toMatchObject({ usd: 10, storageMB: 250, aiCalls: 150 });
  });
});