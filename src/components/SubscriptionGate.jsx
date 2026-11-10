import { Navigate, Outlet, useLocation } from "@/lib/router";
import { useSubscription } from "@/lib/SubscriptionContext";
import { SUBSCRIPTIONS_ENABLED } from "@/lib/featureFlags";

/**
 * Wraps the signed-in screens. When the trial or paid plan has lapsed the user
 * is sent to the plan screen instead. Fails open while the state is loading so
 * a slow request never locks anyone out.
 *
 * While SUBSCRIPTIONS_ENABLED is false the gate is bypassed entirely: no expiry
 * checks and no redirects, every signed-in user gets full access.
 */
export default function SubscriptionGate({ children }) {
  const { subscription, loading } = useSubscription();
  const location = useLocation();
  const expired = SUBSCRIPTIONS_ENABLED && !loading && subscription?.status === "expired";

  if (expired && location.pathname !== "/subscription-plans") {
    return <Navigate to="/subscription-plans" replace />;
  }
  return children ?? <Outlet />;
}