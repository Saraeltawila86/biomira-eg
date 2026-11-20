import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";

// Reads an uploaded lab report from the signed-in user's private storage.
export const extractLabResults = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { file_uri: string }) => {
    if (!input || typeof input.file_uri !== "string" || !input.file_uri) throw new Error("file_uri is required");
    return { file_uri: input.file_uri };
  })
  .handler(async ({ data, context }) => {
    const apiKey = process.env['GEMINI_API_KEY'];
    if (!apiKey) throw new Error("Google Gemini is not configured yet. Please contact Biomira support.");
    const { assertAiAccess } = await import("@/lib/server/ai-access");
    await assertAiAccess(context.supabase, context.userId);
    const { extractFromReport } = await import("@/lib/server/lab-extraction.server");
    return extractFromReport(context.supabase, context.userId, data.file_uri, apiKey);
  });

export const generateHealthInsights = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: Record<string, unknown>) => input ?? {})
  .handler(async ({ data, context }) => {
    const apiKey = process.env['GEMINI_API_KEY'];
    if (!apiKey) throw new Error("Google Gemini is not configured yet. Please contact Biomira support.");
    const { assertAiAccess } = await import("@/lib/server/ai-access");
    await assertAiAccess(context.supabase, context.userId);
    const { healthInsights } = await import("@/lib/server/insights.server");
    return (await healthInsights(data, apiKey)) as Json;
  });

export const generateCollectiveInsights = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: Record<string, unknown>) => input ?? {})
  .handler(async ({ data, context }) => {
    const apiKey = process.env['GEMINI_API_KEY'];
    if (!apiKey) throw new Error("Google Gemini is not configured yet. Please contact Biomira support.");
    const { assertAiAccess } = await import("@/lib/server/ai-access");
    await assertAiAccess(context.supabase, context.userId);
    const { collectiveInsights } = await import("@/lib/server/insights.server");
    return (await collectiveInsights(data, apiKey)) as Json;
  });
