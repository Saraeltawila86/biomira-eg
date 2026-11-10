import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "@/api/client";
import { SUBSCRIPTIONS_ENABLED } from "@/lib/featureFlags";

const SubscriptionContext = createContext(null);

/**
 * Loads the signed-in user's subscription once per session. The backend
 * creates the 1-week trial on first load and expires lapsed plans, so
 * `subscription.status` is always the current truth.
 */
export function SubscriptionProvider({ children }) {
  const [subscription, setSubscription] = useState(null);
  const [hasAccess, setHasAccess] = useState(true);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    // Subscriptions are paused: don't create or touch any subscription record.
    if (!SUBSCRIPTIONS_ENABLED) {
      setSubscription(null);
      setLoading(false);
      return;
    }
    try {
      const res = await api.functions.invoke("ensureSubscription", {});
      setSubscription(res.data?.subscription || null);
      setHasAccess(res.data?.has_access !== false);
    } catch {
      setSubscription(null);
      setHasAccess(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!SUBSCRIPTIONS_ENABLED) {
      setLoading(false);
      return;
    }
    (async () => {
      const authed = await api.auth.isAuthenticated().catch(() => false);
      if (!authed) {
        setLoading(false);
        return;
      }
      await refresh();
    })();
  }, [refresh]);

  return (
    <SubscriptionContext.Provider value={{ subscription, hasAccess, loading, refresh }}>
      {children}
    </SubscriptionContext.Provider>
  );
}

export function useSubscription() {
  return useContext(SubscriptionContext) || { subscription: null, hasAccess: true, loading: false, refresh: async () => {} };
}