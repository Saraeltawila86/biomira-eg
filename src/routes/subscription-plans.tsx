import { createFileRoute } from "@tanstack/react-router";
import SubscriptionPlans from "@/views/SubscriptionPlans";
import ProtectedRoute from "@/components/ProtectedRoute";
import { Navigate } from "@/lib/router";
import { SUBSCRIPTIONS_ENABLED } from "@/lib/featureFlags";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/subscription-plans")({
  head: () => pageHead("Plans", "Choose a BioMira plan to keep tracking your lab results."),
  component: Page,
});

function Page() {
  return (
    <ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />}>
      {SUBSCRIPTIONS_ENABLED ? <SubscriptionPlans /> : <Navigate to="/" replace />}
    </ProtectedRoute>
  );
}
