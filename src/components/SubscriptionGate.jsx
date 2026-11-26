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
// Pages that stay open after the trial ends: the plan screen itself, legal
// pages, and account/sign-in screens (so members can still sign out or in).
const EXEMPT = ["/subscription-plans", "/terms", "/privacy", "/privacy-data", "/login", "/register", "/forgot-password", "/reset-password", "/welcome", "/api"];
export function isExemptPath(path) {
  return EXEMPT.some((p) => path === p || path.startsWith(p + "/"));
}

export default function SubscriptionGate({ children }) {
  const { hasAccess, loading } = useSubscription();
  const location = useLocation();
  const expired = SUBSCRIPTIONS_ENABLED && !loading && hasAccess === false;

  if (expired && !isExemptPath(location.pathname)) {
    return <Navigate to="/subscription-plans" replace />;
  }
  return children ?? <Outlet />;
}