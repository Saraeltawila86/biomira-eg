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
    const { extractFromReport } = await import("@/lib/server/lab-extraction.server");
    return extractFromReport(context.supabase, context.userId, data.file_uri);
  });

export const generateHealthInsights = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: Record<string, unknown>) => input ?? {})
  .handler(async ({ data }) => {
    const { healthInsights } = await import("@/lib/server/insights.server");
    return (await healthInsights(data)) as Json;
  });

export const generateCollectiveInsights = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: Record<string, unknown>) => input ?? {})
  .handler(async ({ data }) => {
    const { collectiveInsights } = await import("@/lib/server/insights.server");
    return (await collectiveInsights(data)) as Json;
  });

type NewMarkerInput = {
  name?: unknown;
  category?: unknown;
  subcategory?: unknown;
  subtitle?: unknown;
  unit?: unknown;
  optimal_lower?: unknown;
  optimal_upper?: unknown;
  good_direction?: unknown;
};

/**
 * Adds tests from a scanned report that the app's test list doesn't have yet,
 * so their results can be saved. Existing tests (same name) are reused.
 */
export const addReportMarkers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { markers?: NewMarkerInput[] }) => {
    const list = Array.isArray(input?.markers) ? input.markers.slice(0, 40) : [];
    const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
    const clip = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");
    return {
      markers: list
        .map((m) => ({
          name: clip(m?.name, 80),
          category: ["Core", "Lipids", "Nutrients"].includes(String(m?.category)) ? String(m?.category) : "Core",
          subcategory: clip(m?.subcategory, 40) || null,
          subtitle: clip(m?.subtitle, 80) || null,
          unit: clip(m?.unit, 30),
          optimal_lower: num(m?.optimal_lower),
          optimal_upper: num(m?.optimal_upper),
          good_direction: ["increase_good", "increase_bad", "neutral"].includes(String(m?.good_direction))
            ? String(m?.good_direction)
            : "neutral",
        }))
        .filter((m) => m.name.length >= 2),
    };
  })
  .handler(async ({ data, context }) => {
    const { assertPlanAccess } = await import("@/lib/server/access");
    await assertPlanAccess(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existing, error } = await supabaseAdmin.from("markers").select("id, name, display_order");
    if (error) throw new Error(error.message);
    const byName = new Map((existing ?? []).map((m) => [m.name.trim().toLowerCase(), m.id]));
    let order = Math.max(0, ...(existing ?? []).map((m) => Number(m.display_order) || 0));
    const ids: Record<string, string> = {};
    for (const m of data.markers) {
      const key = m.name.toLowerCase();
      const found = byName.get(key);
      if (found) {
        ids[m.name] = found;
        continue;
      }
      order += 1;
      const { data: row, error: insertError } = await supabaseAdmin
        .from("markers")
        .insert({ ...m, display_order: order, created_by_id: context.userId })
        .select("id")
        .single();
      if (insertError || !row) throw new Error(insertError?.message || "Could not add the new test.");
      byName.set(key, row.id);
      ids[m.name] = row.id;
    }
    return { ids };
  });
