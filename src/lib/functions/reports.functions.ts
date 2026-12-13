import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

function reportPath(input: string, userId: string) {
  const raw = String(input || "");
  const path = raw.startsWith("lab-reports/") ? raw.slice("lab-reports/".length) : raw;
  if (!path.startsWith(`${userId}/`) || path.includes("..") || path.length > 500) {
    throw new Error("Invalid report path");
  }
  return path;
}

export const deleteUploadedReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { attachmentUrl: string }) => {
    if (!input || typeof input.attachmentUrl !== "string") throw new Error("Report is required");
    return { attachmentUrl: input.attachmentUrl };
  })
  .handler(async ({ data, context }) => {
    const path = reportPath(data.attachmentUrl, context.userId);
    const { data: result, error } = await context.supabase.rpc("delete_report_data", { _attachment_url: data.attachmentUrl });
    if (error) throw new Error("The report could not be deleted. Nothing else was changed.");

    // Database and file storage are separate systems. Retry the private-file
    // removal once and never report success unless both sides have completed.
    let removal = await context.supabase.storage.from("lab-reports").remove([path]);
    if (removal.error) removal = await context.supabase.storage.from("lab-reports").remove([path]);
    if (removal.error) {
      throw new Error("The report results were removed, but its private file could not be removed. Please try again.");
    }
    return { ok: true as const, result };
  });

export const removeDuplicateForReplacement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { deleteId: string }) => {
    if (!input?.deleteId) throw new Error("Result is required");
    return { deleteId: input.deleteId };
  })
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("remove_result_for_replacement", { _delete_id: data.deleteId });
    if (error) throw new Error("The existing result could not be replaced. Please try again.");
    return { ok: true as const };
  });

export const resolveDuplicateResult = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { keepId: string; deleteId: string }) => {
    if (!input?.keepId || !input?.deleteId || input.keepId === input.deleteId) throw new Error("Choose one result to keep");
    return { keepId: input.keepId, deleteId: input.deleteId };
  })
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("resolve_duplicate_result", {
      _keep_id: data.keepId,
      _delete_id: data.deleteId,
    });
    if (error) throw new Error("The duplicate could not be resolved. Please try again.");
    return { ok: true as const };
  });
