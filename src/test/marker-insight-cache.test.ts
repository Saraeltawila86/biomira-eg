import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ filter: vi.fn(), create: vi.fn(), invoke: vi.fn() }));
vi.mock("@/api/client", () => ({ api: { entities: { Insight: { filter: mocks.filter, create: mocks.create } }, functions: { invoke: mocks.invoke } } }));
import { loadOrGenerateMarkerInsights } from "@/lib/insightCache";

const marker = { id: "cr", name: "Creatinine", name_ar: "الكرياتينين", unit: "mg/dL", optimal_lower: 0.5, optimal_upper: 1.1 };
const results = [{ id: "r", marker_id: "cr", test_date: "2026-12-01", value: 0.77, unit: "mg/dL" }];
describe("marker insight generation", () => {
  beforeEach(() => { vi.resetAllMocks(); mocks.filter.mockResolvedValue({ items: [] }); });
  it("returns an empty saved state without calling AI on page opening", async () => {
    const response = await loadOrGenerateMarkerInsights(marker, results);
    expect(response.insights).toBeNull();
    expect(mocks.invoke).not.toHaveBeenCalled();
  });
  it("generates and saves valid insights on an explicit request", async () => {
    mocks.invoke.mockResolvedValue({ data: { insights: ["Your Creatinine result is within the supplied limits."] } });
    mocks.create.mockResolvedValue({ id: "saved" });
    const response = await loadOrGenerateMarkerInsights(marker, results, { force: true });
    expect(response.insights).toEqual(["Your Creatinine result is within the supplied limits."]);
    expect(mocks.create).toHaveBeenCalledOnce();
  });
  it("does not save an error or empty response as successful insights", async () => {
    mocks.invoke.mockResolvedValue({ data: { error: "Unavailable" } });
    await expect(loadOrGenerateMarkerInsights(marker, results, { force: true })).rejects.toThrow("Insight generation failed");
    expect(mocks.create).not.toHaveBeenCalled();
  });
});