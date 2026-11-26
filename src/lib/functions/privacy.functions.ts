import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
async function bearer() {
  const { getRequest } = await import("@tanstack/react-start/server");
  return (getRequest().headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
}

import type { Json } from "@/integrations/supabase/types";

export const exportMyData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { exportMyData } = await import("@/lib/server/privacy.server");
    return (await exportMyData(context.supabase, context.userId)) as unknown as Json;
  });

export const requestAccountDeletion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { confirm: string }) => {
    if (input?.confirm !== "DELETE") throw new Error('Type DELETE to confirm.');
    return { confirm: "DELETE" };
  })
  .handler(async ({ context }) => {
    const { requestDeletion } = await import("@/lib/server/privacy.server");
    return requestDeletion(context.userId, await bearer());
  });

export const cancelAccountDeletion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { cancelPendingDeletion } = await import("@/lib/server/privacy.server");
    return cancelPendingDeletion(context.userId);
  });

export const signOutAllDevices = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("audit_log").insert({ user_id: context.userId, action: "sign_out_all" });
    const jwt = await bearer();
    if (jwt) await supabaseAdmin.auth.admin.signOut(jwt, "global").catch(() => null);
    return { ok: true };
  });

export const adminComplianceSummary = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Forbidden");
    const sb = context.supabase;
    const since = new Date(Date.now() - 7 * 86400000).toISOString();
    const [consents, requests, deletions, failed, incidents, ai] = await Promise.all([
      sb.from("consent_records").select("consent_type, status, user_id, created_at").order("created_at", { ascending: false }).limit(5000),
      sb.from("privacy_requests").select("id, request_type, message, status, due_date, user_email, created_at").neq("status", "closed").order("due_date"),
      sb.from("account_deletions").select("id, status, requested_at, purge_after").eq("status", "pending").order("purge_after"),
      sb.from("audit_log").select("id", { count: "exact", head: true }).eq("action", "sign_in_failed").gte("created_at", since),
      sb.from("incidents").select("*").order("created_at", { ascending: false }).limit(50),
      sb.from("ai_processing_log").select("id", { count: "exact", head: true }).gte("created_at", since),
    ]);
    // Consent statistics: latest choice per member per type.
    const seen = new Set<string>();
    const stats: Record<string, { granted: number; withdrawn: number }> = {};
    for (const c of consents.data ?? []) {
      const k = `${c.user_id}:${c.consent_type}`;
      if (seen.has(k)) continue;
      seen.add(k);
      stats[c.consent_type] ??= { granted: 0, withdrawn: 0 };
      stats[c.consent_type]![c.status as "granted" | "withdrawn"]++;
    }
    return {
      consent_stats: stats,
      requests: requests.data ?? [],
      deletions: deletions.data ?? [],
      failed_logins_7d: failed.count ?? 0,
      ai_requests_7d: ai.count ?? 0,
      incidents: incidents.data ?? [],
    } as unknown as Json;
  });
