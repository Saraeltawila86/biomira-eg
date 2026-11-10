import { describe, expect, it } from "vitest";
import { PLAN_CONFIG, TRIAL_DAYS } from "@/lib/server/plans";
import { currencyForCountry, quotePlan } from "@/lib/currency";
import { paidLessThanBilled, toMinor } from "@/lib/server/xpay";

describe("plans", () => {
  it("first-time members get a free 1-week trial", () => {
    expect(TRIAL_DAYS).toBe(7);
    expect(PLAN_CONFIG["trial"]).toMatchObject({ usd: 0, days: 7 });
  });
  it("plan 1 is 2 years for $5", () => {
    expect(PLAN_CONFIG["plan_2y"]).toMatchObject({ usd: 5, days: 730 });
  });
  it("plan 2 is 5 years for $10", () => {
    expect(PLAN_CONFIG["plan_5y"]).toMatchObject({ usd: 10, days: 1825 });
  });
});

describe("local currency", () => {
  it("visitors in Egypt see and pay in EGP", () => {
    expect(currencyForCountry("EG")).toBe("EGP");
    const q = quotePlan(5, "EGP", { EGP: 50 });
    expect(q.charge).toEqual({ amount: 250, currency: "EGP" });
    expect(q.display).toEqual({ amount: 250, currency: "EGP" });
    expect(q.estimate).toBe(false);
  });
  it("visitors in Saudi Arabia pay in SAR", () => {
    expect(currencyForCountry("SA")).toBe("SAR");
    expect(quotePlan(10, "SAR", { SAR: 3.75 }).charge).toEqual({ amount: 37.5, currency: "SAR" });
  });
  it("visitors in Kuwait see and pay in KWD", () => {
    expect(currencyForCountry("KW")).toBe("KWD");
    expect(quotePlan(5, "KWD", { KWD: 0.307 }).charge).toEqual({ amount: 1.54, currency: "KWD" });
  });
  it("currencies XPay can't charge in show locally but are charged in USD", () => {
    const q = quotePlan(5, "INR", { INR: 84 });
    expect(q.display).toEqual({ amount: 420, currency: "INR" });
    expect(q.charge).toEqual({ amount: 5, currency: "USD" });
    expect(q.estimate).toBe(true);
  });
  it("falls back to USD when there is no exchange rate", () => {
    expect(quotePlan(5, "EGP", {}).charge).toEqual({ amount: 5, currency: "USD" });
  });
});

describe("payment check", () => {
  it("does not activate a plan when less was paid than billed", () => {
    expect(paidLessThanBilled({ billed_amount: 250, billed_currency: "EGP" }, { minor: 500, currency: "EGP" })).toBe(true);
    expect(paidLessThanBilled({ billed_amount: 250, billed_currency: "EGP" }, { minor: 25000, currency: "EGP" })).toBe(false);
  });
  it("sends XPay amounts in minor units (3 decimals for the Gulf dinars)", () => {
    expect(toMinor(270, "EGP")).toBe(27000);
    expect(toMinor(1.54, "KWD")).toBe(1540);
  });
});
