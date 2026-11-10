import { createServerFn } from "@tanstack/react-start";

/**
 * Sends a password-reset email. For people who used Biomira before the move,
 * this also prepares their new account first: the reset link proves they own
 * the email, and on confirmation their previous profile and records are linked.
 * Always answers the same way so it never reveals whether an email is known.
 */
export const requestPasswordReset = createServerFn({ method: "POST" })
  .inputValidator((input: { email?: string; redirectTo?: string }) => {
    const email = String(input?.email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new Error("Enter a valid email address");
    return { email, redirectTo: String(input?.redirectTo || "") };
  })
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { getRequest } = await import("@tanstack/react-start/server");
    const origin = new URL(getRequest().url).origin;
    const redirectTo = data.redirectTo.startsWith(`${origin}/`) ? data.redirectTo : `${origin}/reset-password`;

    try {
      const { data: legacy } = await supabaseAdmin
        .from("legacy_users")
        .select("legacy_id, full_name, claimed_by")
        .ilike("email", data.email)
        .is("claimed_by", null)
        .limit(2);
      if (legacy && legacy.length === 1) {
        const { data: existing } = await supabaseAdmin.from("profiles").select("id").ilike("email", data.email).limit(1);
        if (!existing?.length) {
          const bytes = new Uint8Array(24);
          crypto.getRandomValues(bytes);
          const placeholder = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
          await supabaseAdmin.auth.admin.createUser({
            email: data.email,
            password: placeholder,
            email_confirm: false,
            user_metadata: { full_name: legacy[0]?.full_name ?? undefined, migrated: true },
          });
        }
      }

      const { createClient } = await import("@supabase/supabase-js");
      const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
      const publicClient = createClient(process.env["SUPABASE_URL"]!, key, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: {
          fetch: (input, init) => {
            const h = new Headers(init?.headers);
            if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
            h.set("apikey", key);
            return fetch(input, { ...init, headers: h });
          },
        },
      });
      await publicClient.auth.resetPasswordForEmail(data.email, { redirectTo });
    } catch (error) {
      console.error("requestPasswordReset failed:", error instanceof Error ? error.message : error);
    }
    return { ok: true };
  });
