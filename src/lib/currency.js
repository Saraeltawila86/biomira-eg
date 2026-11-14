// Currency helpers shared by the plan screen and the server-side checkout, so
// the price a visitor sees is exactly the amount XPay is asked to charge.
// Plan prices are held in USD and converted with the daily exchange rates.

/** Currencies the BioMira XPay account can charge in (settled to the merchant in EGP). */
export const XPAY_CURRENCIES = ["EGP", "USD", "EUR", "GBP", "SAR", "AED", "KWD", "QAR", "BHD", "OMR", "JOD", "LYD", "AUD", "CAD", "CNY"];

const EURO_COUNTRIES = [
  "AT", "BE", "CY", "DE", "EE", "ES", "FI", "FR", "GR", "HR", "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PT", "SI", "SK",
];

/** Country (ISO 3166-1 alpha-2) -> local currency. */
export const COUNTRY_CURRENCY = {
  EG: "EGP", SA: "SAR", AE: "AED", GB: "GBP", US: "USD",
  KW: "KWD", QA: "QAR", BH: "BHD", OM: "OMR", JO: "JOD", LB: "LBP", IQ: "IQD", SY: "SYP", YE: "YER", PS: "ILS", IL: "ILS",
  LY: "LYD", TN: "TND", DZ: "DZD", MA: "MAD", SD: "SDG", TR: "TRY", IR: "IRR",
  NG: "NGN", KE: "KES", ZA: "ZAR", GH: "GHS", ET: "ETB",
  CA: "CAD", MX: "MXN", BR: "BRL", AR: "ARS", CL: "CLP", CO: "COP",
  AU: "AUD", NZ: "NZD", JP: "JPY", CN: "CNY", HK: "HKD", SG: "SGD", MY: "MYR", ID: "IDR", TH: "THB", PH: "PHP",
  IN: "INR", PK: "PKR", BD: "BDT", KR: "KRW",
  CH: "CHF", SE: "SEK", NO: "NOK", DK: "DKK", PL: "PLN", CZ: "CZK", HU: "HUF", RO: "RON", BG: "BGN", RU: "RUB", UA: "UAH",
  ...Object.fromEntries(EURO_COUNTRIES.map((c) => [c, "EUR"])),
};

const TIMEZONE_COUNTRY = {
  "Africa/Cairo": "EG", "Asia/Riyadh": "SA", "Asia/Dubai": "AE", "Europe/London": "GB", "Asia/Kuwait": "KW",
  "Asia/Qatar": "QA", "Asia/Bahrain": "BH", "Asia/Muscat": "OM", "Asia/Amman": "JO", "Asia/Beirut": "LB",
  "Asia/Baghdad": "IQ", "Africa/Tripoli": "LY", "Africa/Tunis": "TN", "Africa/Algiers": "DZ", "Africa/Casablanca": "MA",
  "Africa/Khartoum": "SD", "Europe/Istanbul": "TR", "Europe/Berlin": "DE", "Europe/Paris": "FR", "Europe/Madrid": "ES",
  "Europe/Rome": "IT", "Europe/Amsterdam": "NL",
};

export function currencyForCountry(country) {
  return COUNTRY_CURRENCY[String(country || "").toUpperCase()] || null;
}

/** Best-effort currency from the device (time zone first, then locale region). */
export function detectCurrency() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const fromTz = currencyForCountry(TIMEZONE_COUNTRY[tz]);
    if (fromTz) return fromTz;
  } catch {
    /* fall through */
  }
  const locales = typeof navigator === "undefined" ? [] : [navigator.language, ...(navigator.languages || [])].filter(Boolean);
  for (const locale of locales) {
    const parts = String(locale).split("-");
    const region = parts.length > 1 ? parts[parts.length - 1] : "";
    const code = currencyForCountry(region);
    if (code) return code;
  }
  return "USD";
}

/** The currency XPay actually charges in: the local one when XPay supports it, otherwise USD. */
export function chargeCurrency(currency) {
  const code = String(currency || "").toUpperCase();
  return XPAY_CURRENCIES.includes(code) ? code : "USD";
}

/** Whole units from 100 upwards, otherwise two decimals. */
export function roundPrice(amount) {
  return amount >= 100 ? Math.round(amount) : Math.round(amount * 100) / 100;
}

/** Converts a USD price into `currency`; null when there is no rate for it. */
export function convertUsd(usd, currency, rates) {
  if (currency === "USD") return usd;
  const rate = Number(rates?.[currency]);
  return rate > 0 ? roundPrice(usd * rate) : null;
}

/**
 * What a plan costs a visitor whose local currency is `currency`.
 * `charge` is what XPay is asked for; `display` is the local amount shown.
 * They are the same unless XPay cannot charge in the local currency.
 */
export function quotePlan(usd, currency, rates) {
  const local = String(currency || "USD").toUpperCase();
  const chargeCode = chargeCurrency(local);
  const chargeAmount = convertUsd(usd, chargeCode, rates);
  const charge = chargeAmount == null ? { amount: usd, currency: "USD" } : { amount: chargeAmount, currency: chargeCode };
  const displayAmount = convertUsd(usd, local, rates);
  const display = displayAmount == null ? charge : { amount: displayAmount, currency: local };
  return { usd, charge, display, estimate: display.currency !== charge.currency };
}

export function currencyLabel(code) {
  return code === "USD" ? "$" : code;
}

/** Formats an already-rounded amount in the given locale. */
export function formatMoney(amount, currency, locale = "en-US") {
  const rounded = roundPrice(amount);
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      currencyDisplay: "code",
      maximumFractionDigits: Number.isInteger(rounded) ? 0 : 2,
    }).format(rounded);
  } catch {
    return `${rounded} ${currency}`;
  }
}
