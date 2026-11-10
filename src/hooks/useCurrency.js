import { useEffect, useState } from "react";
import { api } from "@/api/client";
import { detectCurrency, formatMoney } from "@/lib/currency";

const OVERRIDE_KEY = "biomira_currency";

/** Daily-cached USD rates + a manually overridable display currency. */
export function useCurrency(locale) {
  const [currency, setCurrencyState] = useState(() => {
    try {
      return localStorage.getItem(OVERRIDE_KEY) || detectCurrency();
    } catch {
      return "USD";
    }
  });
  const [rates, setRates] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await api.functions.invoke("getExchangeRates", {});
        if (!cancelled) setRates(res.data?.rates || null);
      } catch {
        if (!cancelled) setRates(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const setCurrency = (code) => {
    try {
      localStorage.setItem(OVERRIDE_KEY, code);
    } catch {
      /* ignore */
    }
    setCurrencyState(code);
  };

  const rate = currency === "USD" ? 1 : rates?.[currency];
  const convert = (usd) => (rate ? usd * rate : null);

  /** Null when no rate is available, so callers can fall back to USD. */
  const formatLocal = (usd) => {
    if (!rate) return null;
    const value = formatMoney(usd * rate, currency, locale);
    return currency === "USD" ? value : `≈ ${value}`;
  };

  return { currency, setCurrency, rates, convert, formatLocal, rate };
}