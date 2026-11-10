import { createFileRoute } from "@tanstack/react-router";

// Server-to-server callback from XPay. Unauthenticated by design, so nothing in
// the request body is trusted: the transaction is re-read from XPay itself and
// activation only happens on a confirmed successful payment.
// Register <app-url>/api/public/xpay-callback as the Callback URL on the XPay API Payment.
export const Route = createFileRoute("/api/public/xpay-callback")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const body: any = await request.json().catch(() => ({}));
          const uuid = String(body?.transaction_uuid || body?.uuid || "").trim();
          if (!uuid) return Response.json({ error: "Missing transaction_uuid" }, { status: 400 });

          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { buildXPayConfig, syncSubscription } = await import("@/lib/server/xpay");
          const cfg = buildXPayConfig({
            apiKey: process.env["XPAY_API_KEY"],
            communityId: process.env["XPAY_COMMUNITY_ID"],
            variableAmountId: process.env["XPAY_VARIABLE_AMOUNT_ID"],
            baseUrl: process.env["XPAY_BASE_URL"],
          });
          if (!cfg.configured) return Response.json({ error: "Payments are not configured" }, { status: 503 });

          const subscription = await syncSubscription(supabaseAdmin, cfg, uuid);
          if (!subscription) return Response.json({ error: "Unknown transaction" }, { status: 404 });
          return Response.json({ ok: true, status: subscription.status, payment_status: subscription.payment_status });
        } catch (error) {
          console.error("xpayCallback error:", error instanceof Error ? error.message : error);
          return Response.json({ error: "Callback failed" }, { status: 500 });
        }
      },
    },
  },
});
