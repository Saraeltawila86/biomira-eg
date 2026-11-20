// Server-only wrapper around Google Gemini (via the Lovable AI Gateway), replacing
// Base44's Core.InvokeLLM: one prompt, optional report attachments, JSON output.
// The gateway key lives only in the server environment; browsers never see it.
import { generateChatCompletion } from "@lovable.dev/ai-gateway";

export const AI_MODEL = "google/gemini-3.8-flash" as const;

export type LlmAttachment =
  | { kind: "image"; dataUrl: string }
  | { kind: "file"; dataUrl: string; filename: string };

type ContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string; detail?: "high" } }
  | { type: "file"; file: { file_data: string; filename: string } };

function messageText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((c: any) => (c?.type === "text" && typeof c.text === "string" ? c.text : ""))
      .join("");
  }
  return "";
}

export async function invokeLLM<T = Record<string, unknown>>(opts: {
  prompt: string;
  schemaName: string;
  response_json_schema: Record<string, unknown>;
  attachments?: LlmAttachment[];
}): Promise<T> {
  const content: ContentPart[] = [{ type: "text", text: `${opts.prompt}\n\nReturn JSON only.` }];
  for (const a of opts.attachments ?? []) {
    if (a.kind === "image") content.push({ type: "image_url", image_url: { url: a.dataUrl, detail: "high" } });
    else content.push({ type: "file", file: { file_data: a.dataUrl, filename: a.filename } });
  }
  const res = await generateChatCompletion({
    model: AI_MODEL,
    messages: [{ role: "user", content }],
    response_format: {
      type: "json_schema",
      json_schema: { name: opts.schemaName, schema: opts.response_json_schema, strict: false },
    },
  });
  const text = messageText(res.choices?.[0]?.message?.content).trim();
  if (!text) throw new Error("The AI service returned an empty answer. Please try again.");
  try {
    return JSON.parse(text) as T;
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]) as T;
    throw new Error("The AI service returned an unreadable answer. Please try again.");
  }
}
