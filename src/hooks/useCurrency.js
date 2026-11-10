import { useEffect, useState } from "react";
import { api } from "@/api/client";
import { currencyForCountry, detectCurrency, formatMoney, quotePlan } from "@/lib/currency";

const OVERRIDE_KEY = "biomira_currency";

/**
 * The visitor's local currency (from where they are connecting, falling back to
 * the device), daily USD rates, and plan quotes. A currency picked by hand wins.
 */
export function useCurrency(locale) {
  const [currency, setCurrencyState] = useState("USD");
  const [rates, setRates] = useState(null);

  useEffect(() => {
    let cancelled = false;
    let override = null;
    try {
      override = localStorage.getItem(OVERRIDE_KEY);
    } catch {
      override = null;
    }
    setCurrencyState(override || detectCurrency());
    if (!override) {
      api.functions
        .invoke("getVisitorCountry", {})
        .then((res) => {
          const code = currencyForCountry(res.data?.country);
          if (!cancelled && code) setCurrencyState(code);
        })
        .catch(() => {});
    }
    api.functions
      .invoke("getExchangeRates", {})
      .then((res) => {
        if (!cancelled) setRates(res.data?.rates || null);
      })
      .catch(() => {
        if (!cancelled) setRates(null);
      });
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

  /** { charge, display, estimate } for a USD price, or null until rates load. */
  const quote = (usd) => (rates || currency === "USD" ? quotePlan(usd, currency, rates || { USD: 1 }) : null);
  const format = (money) => formatMoney(money.amount, money.currency, locale);

  return { currency, setCurrency, rates, quote, format };
}
