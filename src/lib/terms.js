import { api } from "@/api/client";
import { TERMS_VERSION } from "@/lib/appConfig";

const PENDING_KEY = "biomira_terms_pending";

/** Called from the sign-up screen the moment the user agrees. Survives the
 *  email-verification / social-login redirect, so acceptance can be stored once
 *  the account actually exists. */
export function markPendingAcceptance(language) {
  try {
    sessionStorage.setItem(
      PENDING_KEY,
      JSON.stringify({ version: TERMS_VERSION, language: language === "ar" ? "ar" : "en", at: new Date().toISOString() })
    );
  } catch {
    /* private mode — acceptance is simply not pre-recorded */
  }
}

export function hasPendingAcceptance() {
  try {
    return Boolean(sessionStorage.getItem(PENDING_KEY));
  } catch {
    return false;
  }
}

/** Writes the stored acceptance once the user is signed in. Keeps the flag on
 *  failure so it is retried on the next load. */
export async function recordPendingAcceptance(user) {
  let raw = null;
  try {
    raw = sessionStorage.getItem(PENDING_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;

  let pending = {};
  try {
    pending = JSON.parse(raw);
  } catch {
    pending = {};
  }

  const me = user || (await api.auth.me());
  const version = pending.version || TERMS_VERSION;

  const existing = await api.entities.TermsAcceptance.filter({ user_id: me.id, version }, { limit: 1 });
  if (!existing.items?.length) {
    await api.entities.TermsAcceptance.create({
      user_id: me.id,
      user_email: me.email,
      version,
      accepted_at: pending.at || new Date().toISOString(),
      language: pending.language === "ar" ? "ar" : "en"
    });
  }

  try {
    sessionStorage.removeItem(PENDING_KEY);
  } catch {
    /* ignore */
  }
  return true;
}