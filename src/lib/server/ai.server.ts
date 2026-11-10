// Server-only wrapper around the Lovable AI Gateway, replacing Base44's
// Core.InvokeLLM: one prompt, optional report attachments, JSON output.
import { generateResponse, type ResponsesInputItem } from "@lovable.dev/ai-gateway";

export type LlmAttachment =
  | { kind: "image"; dataUrl: string }
  | { kind: "file"; dataUrl: string; filename: string };

type ResponseLike = { output?: unknown };

function responseText(res: ResponseLike): string {
  const parts: string[] = [];
  const output = Array.isArray(res.output) ? res.output : [];
  for (const item of output as Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>) {
    if (item?.type !== "message") continue;
    for (const c of item.content ?? []) {
      if (c?.type === "output_text" && typeof c.text === "string") parts.push(c.text);
    }
  }
  return parts.join("");
}

export async function invokeLLM<T = Record<string, unknown>>(opts: {
  prompt: string;
  schemaName: string;
  response_json_schema: Record<string, unknown>;
  attachments?: LlmAttachment[];
}): Promise<T> {
  const content: Array<Record<string, unknown>> = [
    { type: "input_text", text: `${opts.prompt}\n\nReturn JSON only.` },
  ];
  for (const a of opts.attachments ?? []) {
    if (a.kind === "image") content.push({ type: "input_image", image_url: a.dataUrl, detail: "high" });
    else content.push({ type: "input_file", file_data: a.dataUrl, filename: a.filename });
  }
  const input = [{ role: "user", content }] as unknown as ResponsesInputItem[];
  const res = await generateResponse({
    model: "openai/gpt-6-astra",
    input,
    text: {
      format: {
        type: "json_schema",
        name: opts.schemaName,
        schema: opts.response_json_schema,
        strict: false,
      },
    },
  });
  const text = responseText(res as ResponseLike).trim();
  if (!text) throw new Error("The AI service returned an empty answer. Please try again.");
  try {
    return JSON.parse(text) as T;
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]) as T;
    throw new Error("The AI service returned an unreadable answer. Please try again.");
  }
}
