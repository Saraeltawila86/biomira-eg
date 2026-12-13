import { describe, expect, it } from "vitest";
import { insightHasWrongLanguage, validCollectiveNarrative } from "@/lib/server/insightValidation";

describe("insight response language", () => {
  it("rejects English prose when Arabic is selected", () => {
    expect(insightHasWrongLanguage({ overview: "Your results are stable and should be discussed with your doctor during your next visit." }, "ar")).toBe(true);
  });
  it("accepts Modern Standard Arabic with readable numeric units", () => {
    expect(insightHasWrongLanguage({ overview: "نتائجك مستقرة بشكل عام. ناقش هذه القيم مع طبيبك في الزيارة القادمة. القيمة 12.5 g/dL ضمن السجل المتاح." }, "ar")).toBe(false);
  });
  it("rejects Arabic prose when English is selected", () => {
    expect(insightHasWrongLanguage({ overview: "نتائجك مستقرة بشكل عام ويجب مناقشتها مع الطبيب خلال الزيارة القادمة." }, "en")).toBe(true);
  });
  it("requires three to five doctor questions in the richer structure", () => {
    const narrative = { overview: "English overview with enough words for validation.", education: [], factors: [], lifestyle: [], history: [], relatedMarkers: [], questions: ["One", "Two"], followUp: [], monitorNext: [], dataQualityNotes: [] };
    expect(validCollectiveNarrative(narrative)).toBe(false);
    expect(validCollectiveNarrative({ ...narrative, questions: ["One", "Two", "Three"] })).toBe(true);
  });
});
