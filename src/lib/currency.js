// Currency display helpers. All plan prices are held in USD; the local amount
// is only an informational equivalent.

export const XPAY_CURRENCIES = ["EGP", "USD", "EUR", "SAR", "AED", "GBP"];

const REGION_CURRENCY = {
  EG: "EGP",
  SA: "SAR",
  AE: "AED",
  GB: "GBP",
  US: "USD",
  DE: "EUR",
  FR: "EUR",
  ES: "EUR",
  IT: "EUR",
  NL: "EUR"
};

/** Best-effort currency from the device locale (region part, e.g. "en-EG"). */
export function detectCurrency() {
  const locales = [navigator.language, ...(navigator.languages || [])].filter(Boolean);
  for (const locale of locales) {
    const parts = String(locale).split("-");
    const region = parts.length > 1 ? parts[parts.length - 1].toUpperCase() : "";
    if (REGION_CURRENCY[region]) return REGION_CURRENCY[region];
  }
  return "USD";
}

export function currencyLabel(code) {
  return code === "USD" ? "$" : code;
}

/** Rounds to something a human would quote, then formats in the given locale. */
export function formatMoney(amount, currency, locale = "en-US") {
  const rounded = amount >= 100 ? Math.round(amount) : Math.round(amount * 100) / 100;
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      maximumFractionDigits: amount >= 100 ? 0 : 2
    }).format(rounded);
  } catch {
    return `${rounded} ${currency}`;
  }
}