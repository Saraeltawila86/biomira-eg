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
    await logAiUse(context.userId, "marker_insight");
    const { healthInsights } = await import("@/lib/server/insights.server");
    return (await healthInsights(data)) as Json;
  });

export const generateCollectiveInsights = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: Record<string, unknown>) => input ?? {})
  .handler(async ({ data, context }) => {
    const { assertAiConsent, logAiUse } = await import("@/lib/server/privacy.server");
    await assertAiConsent(context.supabase, context.userId);
    await logAiUse(context.userId, "collective_insights");
    const { collectiveInsights } = await import("@/lib/server/insights.server");
    return (await collectiveInsights(data)) as Json;
  });
