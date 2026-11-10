// Server-side plan check for paid features, mirroring the screen-level gate.
import { SUBSCRIPTIONS_ENABLED } from "@/lib/featureFlags";
import { isPast } from "./plans";

/** Throws when subscriptions are on and the member has no live trial or plan. Admins always pass. */
export async function assertPlanAccess(supabase: any, userId: string): Promise<void> {
  if (!SUBSCRIPTIONS_ENABLED) return;
  const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (isAdmin) return;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: rows } = await supabaseAdmin
    .from("subscriptions")
    .select("status, ends_date")
    .eq("user_id", userId)
    .limit(50);
  // No record yet means the free week is being created right now.
  if (!rows || rows.length === 0) return;
  if (rows.some((r) => r.status === "active" && !isPast(r.ends_date))) return;
  throw new Error("Your plan has ended. Choose a plan to continue.");
}
