import { describe, expect, it } from "vitest";
import { insightHasWrongLanguage, validCollectiveNarrative } from "@/lib/server/insightValidation";
import { englishInsightMarkerNames } from "@/lib/insightMarkerNames";

describe("insight response language", () => {
  it("keeps English marker names inside Arabic prose without changing saved input", () => {
    const saved = { education: [{ markerId: "cr", marker: "الكرياتينين", explanation: "قيمة الكرياتينين مستقرة ضمن النتائج المسجلة." }], questions: ["هل تغيرت قيمة الكرياتينين؟"] };
    const display = englishInsightMarkerNames(saved, [{ id: "cr", name: "Creatinine", nameAr: "الكرياتينين" }]);
    expect(display.education[0]!.marker).toBe("Creatinine");
    expect(display.education[0]!.explanation).toContain("Creatinine");
    expect(display.questions[0]).toBe("هل تغيرت قيمة Creatinine؟");
    expect(saved.education[0]!.marker).toBe("الكرياتينين");
  });
  it("does not reject Arabic explanations because catalogue marker fields are English", () => {
    expect(insightHasWrongLanguage({ overview: "نتائجك مستقرة بشكل عام. ناقش هذه القيم مع طبيبك في الزيارة القادمة للتحقق من صحتك.", education: Array.from({ length: 20 }, () => ({ markerId: "some-marker-id", marker: "Mean Corpuscular Haemoglobin Concentration" })) }, "ar")).toBe(false);
  });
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
