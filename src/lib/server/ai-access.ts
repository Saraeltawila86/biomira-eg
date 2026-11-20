import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { assertPlanAccess } from "./access";

export async function assertAiAccess(supabase: SupabaseClient<Database>, userId: string) {
  await assertPlanAccess(supabase, userId);
  const { data, error } = await supabase.rpc("consume_ai_allowance");
  if (error) throw new Error("Could not check your AI allowance. Please try again later.");
  if (data === "minute") throw new Error("Too many AI requests. Please wait one minute and try again.");
  if (data === "day") throw new Error("The daily AI allowance has been reached. Please try again tomorrow (UTC).");
  if (data !== "ok") throw new Error("AI access is unavailable. Please try again later.");
}