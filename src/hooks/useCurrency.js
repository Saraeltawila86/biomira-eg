import { useEffect, useState } from "react";
import { api } from "@/api/client";
import { currencyForCountry, detectCurrency, formatMoney, quotePlan } from "@/lib/currency";

// Older builds let members pick a currency by hand; that choice no longer applies.
const OLD_OVERRIDE_KEY = "biomira_currency";

/**
 * The visitor's local currency, decided by where they are connecting from
 * (their internet connection's country), with the device's region only as a
 * first guess while that answer loads. Members cannot change it by hand.
 */
export function useCurrency(locale) {
  const [currency, setCurrency] = useState("USD");
  const [rates, setRates] = useState(null);

  useEffect(() => {
    let cancelled = false;
    try {
      localStorage.removeItem(OLD_OVERRIDE_KEY);
    } catch {
      /* storage unavailable */
    }
    setCurrency(detectCurrency());
    api.functions
      .invoke("getVisitorCountry", {})
      .then((res) => {
        const code = currencyForCountry(res.data?.country);
        if (!cancelled && code) setCurrency(code);
      })
      .catch(() => {});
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

  /** { charge, display, estimate } for a USD price, or null until rates load. */
  const quote = (usd) => (rates || currency === "USD" ? quotePlan(usd, currency, rates || { USD: 1 }) : null);
  const format = (money) => formatMoney(money.amount, money.currency, locale);

  return { currency, rates, quote, format };
}
