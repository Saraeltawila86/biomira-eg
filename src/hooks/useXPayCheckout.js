import { useCallback, useEffect, useState } from "react";
import { api } from "@/api/client";
import { useSubscription } from "@/lib/SubscriptionContext";
import { useI18n } from "@/lib/i18n";

const RETURN_KEY = "biomira_pending_txn";

function errorMessage(error, fallback) {
  return error?.response?.data?.error || error?.data?.error || error?.message || fallback;
}

/**
 * XPay flow: create the payment server-side, hand the browser over to XPay's
 * checkout, then on return confirm the real transaction state server-side
 * before treating the plan as paid.
 */
export function useXPayCheckout() {
  const { refresh } = useSubscription();
  const { t, lang } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState(null);

  const start = useCallback(
    async ({ plan, currency }) => {
      setBusy(true);
      setError("");
      try {
        const res = await api.functions.invoke("createXPayCheckout", {
          plan,
          currency,
          language: lang
        });
        const data = res.data || {};
        if (!data.checkout_url) {
          setError(data.error || t("pay.error"));
          return;
        }
        try {
          sessionStorage.setItem(RETURN_KEY, data.session_id);
        } catch {
          /* ignore */
        }
        window.location.href = data.checkout_url;
      } catch (e) {
        setError(errorMessage(e, t("pay.error")));
      } finally {
        setBusy(false);
      }
    },
    [lang, t]
  );

  const check = useCallback(
    async (uuid) => {
      setBusy(true);
      try {
        const res = await api.functions.invoke("syncXPayTransaction", { session_id: uuid });
        const subscription = res.data?.subscription;
        const state =
          subscription?.payment_status === "paid" ? "success" : subscription?.payment_status === "failed" ? "failed" : "pending";
        setStatus({ state, subscription, uuid });
        if (state !== "pending") {
          try {
            sessionStorage.removeItem(RETURN_KEY);
          } catch {
            /* ignore */
          }
        }
        if (state === "success") await refresh();
      } catch {
        setStatus({ state: "pending", subscription: null, uuid });
      } finally {
        setBusy(false);
      }
    },
    [refresh]
  );

  // Returning from XPay's checkout.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    let stored = null;
    try {
      stored = sessionStorage.getItem(RETURN_KEY);
    } catch {
      stored = null;
    }
    const fromUrl = params.get("session_id");
    const uuid = (fromUrl && fromUrl.startsWith("cs_") ? fromUrl : null) || stored;
    if (!uuid) return;
    if (fromUrl) window.history.replaceState({}, "", window.location.pathname);
    check(uuid);
  }, [check]);

  return { start, check, busy, error, status, clearStatus: () => setStatus(null) };
}