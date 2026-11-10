import { useEffect } from "react";
import { api } from "@/api/client";
import { useI18n } from "@/lib/i18n";

export const LANG_CHOSEN_KEY = "biomira_lang_chosen";

/**
 * Runs once per signed-in session: adopts the language saved on the profile for
 * a user who has never chosen one on this device. (The Disclaimer & Terms
 * acceptance is handled by TermsGate, which blocks the app until it is stored.)
 */
export default function AppBootstrap({ children }) {
  const { setLang } = useI18n();

  useEffect(() => {
    (async () => {
      const authed = await api.auth.isAuthenticated().catch(() => false);
      if (!authed) return;
      const me = await api.auth.me().catch(() => null);
      if (!me) return;
      if (!localStorage.getItem(LANG_CHOSEN_KEY) && (me.language === "ar" || me.language === "en")) {
        setLang(me.language);
      }
    })();
  }, [setLang]);

  return children;
}