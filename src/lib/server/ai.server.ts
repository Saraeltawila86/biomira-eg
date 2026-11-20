// Direct Google Gemini only. Called exclusively by authenticated server functions.
export const AI_MODEL = "gemini-3.5-flash-lite" as const;
export const MAX_PROMPT_CHARS = 120_000;
export const MAX_ATTACHMENT_BYTES = 12 * 1024 * 1024;
export const MAX_OUTPUT_TOKENS = 16_384;

export type LlmAttachment =
  | { kind: "image"; dataUrl: string }
  | { kind: "file"; dataUrl: string; filename: string };

type GeminiPart = { text: string } | { inlineData: { mimeType: string; data: string } };

export function geminiParts(prompt: string, attachments: LlmAttachment[] = []): GeminiPart[] {
  if (!prompt.trim() || prompt.length > MAX_PROMPT_CHARS) {
    throw new Error("The AI request is too large. Please use a smaller set of results.");
  }
  if (attachments.length > 1) throw new Error("Please analyse one report at a time.");
  const parts: GeminiPart[] = [{ text: `${prompt}\n\nReturn JSON only.` }];
  for (const attachment of attachments) {
    const match = attachment.dataUrl.match(/^data:([^;,]+);base64,([A-Za-z0-9+/]+={0,2})$/);
    const mime = match?.[1];
    const data = match?.[2];
    if (!mime || !data) throw new Error("The report could not be read. Please upload it again.");
    const mimeType = mime === "application/octet-stream" && attachment.kind === "file" && /\.pdf$/i.test(attachment.filename)
      ? "application/pdf" : mime;
    if (!["application/pdf", "image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"].includes(mimeType)) {
      throw new Error("Please upload a PDF or a supported report image.");
    }
    const bytes = data.length * 3 / 4 - (data.endsWith("==") ? 2 : data.endsWith("=") ? 1 : 0);
    if (bytes > MAX_ATTACHMENT_BYTES) throw new Error("The report is too large. Please upload a file smaller than 12 MB.");
    parts.push({ inlineData: { mimeType, data } });
  }
  return parts;
}

export function geminiError(status: number): Error {
  if (status === 429) return new Error("Google Gemini's usage limit has been reached. Please try again later.");
  if (status === 402) return new Error("Google Gemini is unavailable because of the account's billing limits.");
  if (status === 401 || status === 403) return new Error("Google Gemini access is unavailable. Please contact Biomira support.");
  if (status === 400 || status === 413) return new Error("Google Gemini could not read this request. Please try a smaller report.");
  return new Error("Google Gemini is temporarily unavailable. Please try again later.");
}

export async function invokeLLM<T = Record<string, unknown>>(opts: {
  prompt: string;
  schemaName: string;
  response_json_schema: Record<string, unknown>;
  attachments?: LlmAttachment[];
}, apiKey: string): Promise<T> {
  if (!apiKey) throw new Error("Google Gemini is not configured yet. Please contact Biomira support.");
  const parts = geminiParts(opts.prompt, opts.attachments);
  let res: Response;
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${AI_MODEL}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: {
          responseMimeType: "application/json",
          responseJsonSchema: opts.response_json_schema,
          maxOutputTokens: MAX_OUTPUT_TOKENS,
        },
      }),
      signal: AbortSignal.timeout(60_000),
      redirect: "manual",
    });
  } catch {
    throw new Error("Google Gemini did not respond in time. Please try again later.");
  }
  if (!res.ok) throw geminiError(res.status);
  try {
    const body = await res.json() as {
      candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean }[] } }[];
    };
    const candidate = body.candidates?.[0];
    if (candidate?.finishReason && candidate.finishReason !== "STOP") {
      throw new Error("Incomplete answer");
    }
    const text = candidate?.content?.parts?.filter((part) => !part.thought).map((part) => part.text ?? "").join("").trim();
    if (!text) throw new Error("Empty answer");
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid answer");
    const required = opts.response_json_schema['required'];
    if (Array.isArray(required) && required.some((key) => typeof key === "string" && !(key in parsed))) throw new Error("Missing fields");
    return parsed as T;
  } catch {
    throw new Error("Google Gemini returned an incomplete or unreadable answer. Please try again.");
  }
}