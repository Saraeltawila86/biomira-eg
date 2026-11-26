import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

// Daily retention job: permanently deletes accounts after the grace period and
// trims old audit logs. Each run is recorded in the audit log.
export const Route = createFileRoute("/api/public/jobs/privacy-retention")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { purgeDueAccounts } = await import("@/lib/server/privacy.server");
        const result = await purgeDueAccounts();
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        await supabaseAdmin.from("audit_log").insert({ action: "retention_run", detail: `purged=${result.purged}` });
        return Response.json({ success: true, ...result });
      },
    },
  },
});
