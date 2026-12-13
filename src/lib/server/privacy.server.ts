// Server-side privacy rules: AI consent enforcement, data export, account deletion.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { AI_MODEL } from "./ai.server";
import { CONSENT_VERSION } from "@/lib/consents";

type Sb = SupabaseClient<Database>;
export const DELETION_GRACE_DAYS = 14;
export const EXPORTS_PER_DAY = 3;
const BUCKET = "lab-reports";

export async function assertAiConsent(supabase: Sb, userId: string) {
  const { data } = await supabase
    .from("consent_records")
    .select("status, version")
    .eq("user_id", userId)
    .eq("consent_type", "ai_processing")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (data?.status !== "granted" || data.version !== CONSENT_VERSION) {
    throw new Error("AI features are off because current AI processing consent is not given. You can turn it on in Settings > Privacy & Consents.");
  }
}

export async function logAiUse(userId: string, feature: string, usage: { input_tokens?: number; output_tokens?: number; total_tokens?: number } = {}) {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("ai_processing_log").insert({ user_id: userId, feature, provider: "Google Gemini", model: AI_MODEL, ...usage });
  } catch {
    // Transparency log failure must not block the feature; no content is logged.
  }
}

async function audit(userId: string, action: string, detail?: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.from("audit_log").insert({ user_id: userId, action, detail: detail ?? null });
}

export async function exportMyData(supabase: Sb, userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const since = new Date(Date.now() - 86400000).toISOString();
  const { count } = await supabaseAdmin
    .from("audit_log").select("id", { count: "exact", head: true })
    .eq("user_id", userId).eq("action", "data_export").gte("created_at", since);
  if ((count ?? 0) >= EXPORTS_PER_DAY) throw new Error(`You can download your data ${EXPORTS_PER_DAY} times a day. Please try again tomorrow.`);

  const q = (t: any, col = "created_by_id") => supabase.from(t).select("*").eq(col, userId);
  const [profile, results, reminders, packages, insights, consents, terms, subs, requests] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
    q("test_results"), q("test_reminders"), q("retest_package_items"), q("insights"),
    q("consent_records", "user_id"), q("terms_acceptances", "user_id"), q("subscriptions", "user_id"), q("privacy_requests", "user_id"),
  ]);
  const files: Array<{ path: string; url: string }> = [];
  const { data: list } = await supabase.storage.from(BUCKET).list(userId, { limit: 1000 });
  for (const f of list ?? []) {
    const path = `${userId}/${f.name}`;
    const { data } = await supabase.storage.from(BUCKET).createSignedUrl(path, 86400);
    if (data?.signedUrl) files.push({ path, url: data.signedUrl });
  }
  await audit(userId, "data_export");
  return {
    exported_at: new Date().toISOString(),
    note: "Report file links expire after 24 hours.",
    profile: profile.data, test_results: results.data ?? [], calendar_events: reminders.data ?? [],
    retest_package_items: packages.data ?? [], insights: insights.data ?? [], consent_history: consents.data ?? [],
    terms_acceptances: terms.data ?? [], subscriptions: subs.data ?? [], privacy_requests: requests.data ?? [],
    report_files: files,
  };
}

async function sha256(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function requestDeletion(userId: string, jwt: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: existing } = await supabaseAdmin.from("account_deletions").select("id").eq("user_id", userId).eq("status", "pending").maybeSingle();
  if (!existing) {
    await supabaseAdmin.from("account_deletions").insert({
      user_id: userId,
      user_hash: await sha256(userId),
      purge_after: new Date(Date.now() + DELETION_GRACE_DAYS * 86400000).toISOString(),
    });
  }
  await audit(userId, "deletion_requested");
  // Sign the account out everywhere straight away.
  if (jwt) await supabaseAdmin.auth.admin.signOut(jwt, "global").catch(() => null);
  return { ok: true, grace_days: DELETION_GRACE_DAYS };
}

export async function cancelPendingDeletion(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("account_deletions").update({ status: "cancelled" })
    .eq("user_id", userId).eq("status", "pending").select("id");
  if (data?.length) await audit(userId, "deletion_cancelled");
  return { cancelled: Boolean(data?.length) };
}

/** Permanently removes accounts whose grace period has ended. Keeps only the hash record. */
export async function purgeDueAccounts() {
  const { supabaseAdmin: admin } = await import("@/integrations/supabase/client.server");
  const { data: due } = await admin.from("account_deletions").select("id, user_id")
    .eq("status", "pending").lte("purge_after", new Date().toISOString()).limit(50);
  let done = 0;
  for (const d of due ?? []) {
    const uid = d.user_id;
    const { data: files } = await admin.storage.from(BUCKET).list(uid, { limit: 1000 });
    if (files?.length) await admin.storage.from(BUCKET).remove(files.map((f) => `${uid}/${f.name}`));
    await admin.from("retest_package_items").delete().eq("created_by_id", uid);
    await admin.from("test_reminders").delete().eq("created_by_id", uid).not("parent_event_id", "is", null);
    await admin.from("test_reminders").delete().eq("created_by_id", uid);
    await admin.from("test_results").delete().eq("created_by_id", uid);
    await admin.from("insights").delete().eq("created_by_id", uid);
    await admin.from("privacy_requests").delete().eq("user_id", uid);
    await admin.from("ai_processing_log").delete().eq("user_id", uid);
    await admin.from("consent_records").delete().eq("user_id", uid);
    await admin.from("terms_acceptances").delete().eq("user_id", uid);
    await admin.from("audit_log").update({ user_id: null }).eq("user_id", uid);
    // Billing records are kept where the law requires; unlink them from the person.
    await admin.from("subscriptions").update({ user_id: null, created_by: null }).eq("user_id", uid);
    await admin.auth.admin.deleteUser(uid).catch(() => null); // cascades profile and roles
    await admin.from("account_deletions").update({ status: "completed", completed_at: new Date().toISOString() }).eq("id", d.id);
    done++;
  }
  // Retention: audit log 12 months.
  await admin.from("audit_log").delete().lt("created_at", new Date(Date.now() - 365 * 86400000).toISOString());
  return { purged: done };
}
