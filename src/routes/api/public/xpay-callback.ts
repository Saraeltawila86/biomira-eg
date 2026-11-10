import { createFileRoute } from "@tanstack/react-router";

// XPay webhook (checkout.session.completed / async_payment_succeeded).
// Unauthenticated by design: the XPay-Signature header is verified with the
// endpoint's signing secret, and the session is then re-read from XPay itself,
// so nothing in the body is trusted. Without XPAY_WEBHOOK_SECRET the app still
// confirms payments when the member returns and on their next visit.
export const Route = createFileRoute("/api/public/xpay-callback")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["XPAY_WEBHOOK_SECRET"] || "";
        if (!secret) return Response.json({ error: "Webhook not configured" }, { status: 503 });
        try {
          const raw = await request.text();
          const { verifyWebhookSignature, readXPayKey, syncSubscription } = await import("@/lib/server/xpay");
          if (!(await verifyWebhookSignature(raw, request.headers.get("xpay-signature"), secret))) {
            return Response.json({ error: "Invalid signature" }, { status: 400 });
          }
          const event: any = JSON.parse(raw);
          const sessionId = String(event?.data?.object?.id || "");
          if (!String(event?.type || "").startsWith("checkout.session.") || !sessionId.startsWith("cs_")) {
            return Response.json({ ok: true, ignored: true });
          }
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const key = readXPayKey({ XPAY_SECRET_KEY: process.env["XPAY_SECRET_KEY"], STRIPE_LIVE_API_KEY: process.env["STRIPE_LIVE_API_KEY"] });
          const subscription = await syncSubscription(supabaseAdmin, key, sessionId);
          return Response.json({ ok: true, found: Boolean(subscription) });
        } catch (error) {
          console.error("xpay webhook error:", error instanceof Error ? error.message : error);
          return Response.json({ error: "Webhook failed" }, { status: 500 });
        }
      },
    },
  },
});
