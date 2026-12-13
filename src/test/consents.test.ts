import { describe, expect, it } from "vitest";
import { CONSENT_VERSION, hasAiConsent, needsConsentScreen } from "../lib/consents";
import { sniffMime } from "../lib/server/lab-extraction.server";

const rec = (consent_type: string, status = "granted", created_at = "2026-11-26T10:00:00Z", version = CONSENT_VERSION) =>
  ({ consent_type, status, created_at, version });
const allRequired = ["terms", "privacy", "health_data", "age_18"].map((t) => rec(t));

describe("consent rules", () => {
  it("existing members with no consent records must see the screen", () => {
    expect(needsConsentScreen([])).toBe(true);
  });
  it("required consents plus an AI answer let the member in, even when AI is declined", () => {
    expect(needsConsentScreen([...allRequired, rec("ai_processing", "withdrawn")])).toBe(false);
  });
  it("a new consent version asks again", () => {
    expect(needsConsentScreen([...allRequired.map((r) => ({ ...r, version: "old" })), rec("ai_processing")])).toBe(true);
  });
  it("an old AI answer asks again even when the required answers are current", () => {
    expect(needsConsentScreen([...allRequired, rec("ai_processing", "granted", "2026-11-26T10:00:00Z", "old")])).toBe(true);
  });
  it("the newest AI record wins, so withdrawing turns AI off", () => {
    expect(hasAiConsent([rec("ai_processing", "granted", "2026-11-01T00:00:00Z"), rec("ai_processing", "withdrawn", "2026-11-20T00:00:00Z")])).toBe(false);
  });
});

describe("upload file type check", () => {
  it("accepts a real PDF and rejects a renamed text file", () => {
    expect(sniffMime(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]))).toBe("application/pdf");
    expect(sniffMime(new TextEncoder().encode("hello world"))).toBeNull();
  });
});
