import { afterEach, describe, expect, it, vi } from "vitest";
import { AI_MODEL, geminiParts, invokeLLM, MAX_ATTACHMENT_BYTES, MAX_OUTPUT_TOKENS, MAX_PROMPT_CHARS } from "@/lib/server/ai.server";
import { healthInsights, collectiveInsights } from "@/lib/server/insights.server";

afterEach(() => vi.unstubAllGlobals());

function answer(payload: unknown) {
  const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({
    candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify(payload) }] } }],
  })));
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}

const options = { prompt: "Analyse saved results", schemaName: "test", response_json_schema: { type: "object", required: ["insights"] } };

describe("direct Google Gemini", () => {
  it("calls only Google's generateContent endpoint with a server header and bounded JSON output", async () => {
    const fetcher = answer({ insights: ["Discuss the trend with your doctor"] });
    expect(await invokeLLM(options, "test-only-credential")).toEqual({ insights: ["Discuss the trend with your doctor"] });
    const call = fetcher.mock.calls[0];
    if (!call) throw new Error("No provider request");
    expect(call[0]).toBe(`https://generativelanguage.googleapis.com/v1beta/models/${AI_MODEL}:generateContent`);
    const init = call[1] as RequestInit;
    expect(new Headers(init.headers).has("x-goog-api-key")).toBe(true);
    const body = JSON.parse(String(init.body));
    expect(body.generationConfig.maxOutputTokens).toBe(MAX_OUTPUT_TOKENS);
    expect(body.generationConfig.responseJsonSchema).toEqual(options.response_json_schema);
    expect(body.contents[0].parts[0].text).toContain(options.prompt);
  });

  it("preserves marker insight input and bilingual directive", async () => {
    const fetcher = answer({ insights: ["معلومات عامة"] });
    const result = await healthInsights({ markerName: "Triglycerides", markerUnit: "mg/dL", optimalUpper: 150, language: "ar", results: [{ test_date: "2026-11-20", value: 160, unit: "mg/dL", status: "attention", upperLimit: 150 }] }, "test-only-credential");
    expect(result).toEqual({ insights: ["معلومات عامة"] });
    const call = fetcher.mock.calls[0];
    if (!call) throw new Error("No marker request");
    const body = JSON.parse(String((call[1] as RequestInit).body));
    expect(body.contents[0].parts[0].text).toContain("Respond only in Arabic.");
    expect(body.contents[0].parts[0].text).toContain("upper 150");
  });

  it("preserves all collective insight fields", async () => {
    const payload = { overview: "One tested marker", education: [], relatedMarkers: [], lifestyle: ["Sleep regularly"], questions: ["When should I retest?"], followUp: ["Discuss with your doctor"] };
    answer(payload);
    expect(await collectiveInsights({ stats: { total: 73, tested: 1, optimal: 1 }, language: "en" }, "test-only-credential")).toEqual(payload);
  });

  it("sends camera images and uploaded PDF bytes without external URLs", () => {
    const image = geminiParts("Read every row", [{ kind: "image", dataUrl: "data:image/png;base64,AQID" }]);
    const pdf = geminiParts("Read every row", [{ kind: "file", dataUrl: "data:application/pdf;base64,AQID", filename: "lab.pdf" }]);
    expect(image[1]).toEqual({ inlineData: { mimeType: "image/png", data: "AQID" } });
    expect(pdf[1]).toEqual({ inlineData: { mimeType: "application/pdf", data: "AQID" } });
  });

  it("limits prompt input", () => {
    expect(() => geminiParts("a".repeat(MAX_PROMPT_CHARS + 1))).toThrow();
    expect(geminiParts("a".repeat(MAX_PROMPT_CHARS))).toHaveLength(1);
  });

  it("limits files to 12 MB", () => {
    expect(MAX_ATTACHMENT_BYTES).toBe(12 * 1024 * 1024);
    expect(() => geminiParts("Read", [{ kind: "image", dataUrl: `data:image/png;base64,${"A".repeat((MAX_ATTACHMENT_BYTES + 3) * 4 / 3)}` }])).toThrow();
  });

  it.each([400, 401, 402, 403, 429, 500, 503])("sanitizes provider failures (%i)", async (status) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("private provider error", { status })));
    await expect(invokeLLM(options, "test-only-credential")).rejects.toThrow(/Google Gemini/);
  });

  it("does not call Google when the key is missing", async () => {
    const fetcher = answer({ insights: [] });
    await expect(invokeLLM(options, "")).rejects.toThrow(/not configured/);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each([{}, [], { other: "wrong shape" }])("rejects incomplete structured answers", async (payload) => {
    answer(payload);
    await expect(invokeLLM(options, "test-only-credential")).rejects.toThrow(/unreadable/);
  });

  it("handles network errors without exposing provider diagnostics", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("private diagnostic")));
    await expect(invokeLLM(options, "test-only-credential")).rejects.toThrow("Google Gemini did not respond in time");
  });
});
