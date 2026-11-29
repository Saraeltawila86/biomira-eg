// ---------------------------------------------------------------- FEATURE FLAGS
// Central switches for the app. Nothing else should hard-code these decisions.

// Set to true to re-enable subscriptions and payments.
// While false: the plan screen, XPay checkout and every upgrade link are hidden,
// trial/expiry checks are skipped, and all users get full access. Subscription
// records and XPay transaction history stay untouched in the database.
export const SUBSCRIPTIONS_ENABLED = false;