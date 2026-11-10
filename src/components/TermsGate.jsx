import { useEffect, useState } from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import { api } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import Logo from "@/components/instahealth/Logo";
import TermsDocument from "@/components/TermsDocument";
import { useAuth } from "@/lib/AuthContext";
import { useI18n } from "@/lib/i18n";
import { TERMS_VERSION } from "@/lib/appConfig";
import { recordPendingAcceptance } from "@/lib/terms";

/**
 * Blocks every signed-in screen until the Disclaimer & Terms of the current
 * version are accepted and stored for that account. Covers every sign-up path
 * (email, Google, Facebook, Apple) and existing accounts without a stored
 * acceptance; guests browse freely.
 */
export default function TermsGate({ children }) {
  const { user, isAuthenticated, isLoadingAuth } = useAuth();
  const { t, lang } = useI18n();
  const [status, setStatus] = useState("checking");
  const [accepted, setAccepted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;

    if (isLoadingAuth) {
      setStatus("checking");
      return () => {
        alive = false;
      };
    }

    if (!isAuthenticated || !user?.id) {
      setStatus("accepted");
      return () => {
        alive = false;
      };
    }

    setStatus("checking");
    (async () => {
      try {
        // A tick on the sign-up screen survives the verification redirect and is
        // written here, before we decide whether to block.
        await recordPendingAcceptance(user).catch(() => null);
        const res = await api.entities.TermsAcceptance.filter(
          { user_id: user.id, version: TERMS_VERSION },
          { limit: 1 }
        );
        if (alive) setStatus(res.items?.length ? "accepted" : "required");
      } catch {
        if (alive) setStatus("required");
      }
    })();

    return () => {
      alive = false;
    };
  }, [isAuthenticated, isLoadingAuth, user?.id]);

  const handleAccept = async () => {
    if (!accepted || saving || !user?.id) return;
    setSaving(true);
    setError("");
    try {
      await api.entities.TermsAcceptance.create({
        user_id: user.id,
        user_email: user.email,
        version: TERMS_VERSION,
        accepted_at: new Date().toISOString(),
        language: lang === "ar" ? "ar" : "en"
      });
      setStatus("accepted");
    } catch {
      setError(t("terms.gateError"));
    } finally {
      setSaving(false);
    }
  };

  if (status === "accepted") return children;

  if (status === "checking") {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-background">
        <Loader2 className="w-7 h-7 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-100">
        <div className="mx-auto max-w-[430px] flex items-center gap-2 px-4 h-14">
          <Logo />
        </div>
      </header>

      <div className="mx-auto max-w-[430px] px-4 pt-4 pb-44">
        <h1 className="text-xl font-bold text-slate-900">{t("terms.title")}</h1>
        <p className="text-sm text-slate-500 mt-1 leading-relaxed">{t("terms.gateIntro")}</p>
        <TermsDocument />
      </div>

      <div className="fixed bottom-0 inset-x-0 bg-white border-t border-slate-100">
        <div className="mx-auto max-w-[430px] px-4 py-3 space-y-2">
          {error && <p className="text-xs text-rose-500">{error}</p>}
          <label className="flex items-start gap-2.5 cursor-pointer">
            <Checkbox checked={accepted} onCheckedChange={(value) => setAccepted(Boolean(value))} className="mt-0.5" />
            <span className="text-xs text-slate-600 leading-relaxed">{t("terms.agree")}</span>
          </label>
          <Button
            onClick={handleAccept}
            disabled={!accepted || saving}
            className="w-full h-11 font-medium"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 me-2 animate-spin" />
                {t("terms.saving")}
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4 me-2" />
                {t("terms.accept")}
              </>
            )}
          </Button>
          <button
            onClick={() => api.auth.logout()}
            className="w-full text-xs text-slate-400 py-1"
          >
            {t("terms.logout")}
          </button>
        </div>
      </div>
    </div>
  );
}