import { describe, expect, it } from "vitest";
import { AI_MODEL } from "@/lib/server/ai.server";

describe("AI provider", () => {
  it("lab-report reading and insights run on Google Gemini", () => {
    expect(AI_MODEL.startsWith("google/gemini")).toBe(true);
  });
});
