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
    const { assertPlanAccess } = await import("@/lib/server/access");
    await assertPlanAccess(context.supabase, context.userId);
    const { assertAiConsent, logAiUse } = await import("@/lib/server/privacy.server");
    await assertAiConsent(context.supabase, context.userId);
    await logAiUse(context.userId, "report_extraction");
    const { extractFromReport } = await import("@/lib/server/lab-extraction.server");
    return extractFromReport(context.supabase, context.userId, data.file_uri);
  });

export const generateHealthInsights = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: Record<string, unknown>) => input ?? {})
  .handler(async ({ data, context }) => {
    const { assertAiConsent, logAiUse } = await import("@/lib/server/privacy.server");
    await assertAiConsent(context.supabase, context.userId);
    const usage = { input_tokens: 0, output_tokens: 0, total_tokens: 0 };
    try {
      const { healthInsights } = await import("@/lib/server/insights.server");
      return (await healthInsights(data, {
        onUsage: (entry: { input_tokens?: number; output_tokens?: number; total_tokens?: number }) => {
          usage.input_tokens += entry.input_tokens || 0;
          usage.output_tokens += entry.output_tokens || 0;
          usage.total_tokens += entry.total_tokens || 0;
        }
      })) as Json;
    } finally {
      await logAiUse(context.userId, "marker_insight", usage);
    }
  });

export const generateCollectiveInsights = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: Record<string, unknown>) => input ?? {})
  .handler(async ({ data, context }) => {
    const { assertAiConsent, logAiUse } = await import("@/lib/server/privacy.server");
    await assertAiConsent(context.supabase, context.userId);
    const usage = { input_tokens: 0, output_tokens: 0, total_tokens: 0 };
    try {
      const { collectiveInsights } = await import("@/lib/server/insights.server");
      return (await collectiveInsights(data, {
        onUsage: (entry: { input_tokens?: number; output_tokens?: number; total_tokens?: number }) => {
          usage.input_tokens += entry.input_tokens || 0;
          usage.output_tokens += entry.output_tokens || 0;
          usage.total_tokens += entry.total_tokens || 0;
        }
      })) as Json;
    } finally {
      await logAiUse(context.userId, "collective_insights", usage);
    }
  });
