import { useEffect, useState } from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import { api } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import Logo from "@/components/instahealth/Logo";
import { useAuth } from "@/lib/AuthContext";
import { useLocation } from "@/lib/router";
import { useI18n } from "@/lib/i18n";
import { TERMS_VERSION } from "@/lib/appConfig";
import { recordPendingAcceptance } from "@/lib/terms";
import { CONSENTS, hasAiConsent, needsConsentScreen } from "@/lib/consents";
import { setAiAllowed } from "@/lib/privacyState";
import MedicalDisclaimer from "@/components/MedicalDisclaimer";

/**
 * Blocks every signed-in screen until the member has answered the separate
 * consents for the current version (Terms, Privacy, health data, AI, 18+ and the
 * optional ones). Covers every sign-up path and existing accounts. Signing in
 * during a deletion grace period cancels the deletion.
 */
export default function TermsGate({ children }) {
  const { user, isAuthenticated, isLoadingAuth } = useAuth();
  const { lang } = useI18n();
  const isAr = lang === "ar";
  const [status, setStatus] = useState("checking");
  const [choices, setChoices] = useState(() => Object.fromEntries(CONSENTS.map((c) => [c.type, false])));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const { pathname } = useLocation();

  useEffect(() => {
    let alive = true;
    if (isLoadingAuth) { setStatus("checking"); return () => { alive = false; }; }
    if (!isAuthenticated || !user?.id) { setStatus("accepted"); return () => { alive = false; }; }
    setStatus("checking");
    (async () => {
      try {
        await recordPendingAcceptance(user).catch(() => null);
        const pending = await api.privacy.pendingDeletion().catch(() => null);
        if (pending) {
          await api.privacy.cancelDeletion().catch(() => null);
          if (alive) setNotice(isAr ? "تم إلغاء حذف حسابك لأنك سجلت الدخول مرة أخرى." : "Your account deletion was cancelled because you signed in again.");
        }
        const rows = await api.privacy.consents();
        setAiAllowed(hasAiConsent(rows));
        if (alive) setStatus(needsConsentScreen(rows) ? "required" : "accepted");
      } catch {
        if (alive) setStatus("required");
      }
    })();
    return () => { alive = false; };
  }, [isAuthenticated, isLoadingAuth, user?.id]);

  const requiredOk = CONSENTS.filter((c) => c.required).every((c) => choices[c.type]);

  const handleAccept = async () => {
    if (!requiredOk || saving || !user?.id) return;
    setSaving(true);
    setError("");
    try {
      await api.privacy.recordConsents(choices, lang);
      // Keep the older Terms acceptance record in step for existing reports.
      await api.entities.TermsAcceptance.create({
        user_id: user.id, user_email: user.email, version: TERMS_VERSION,
        accepted_at: new Date().toISOString(), language: isAr ? "ar" : "en"
      }).catch(() => null);
      setAiAllowed(choices.ai_processing);
      setStatus("accepted");
    } catch {
      setError(isAr ? "تعذر حفظ اختياراتك. حاول مرة أخرى." : "Could not save your choices. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  // The legal texts linked from the consent screen must always be readable.
  if (status === "accepted" || pathname === "/terms" || pathname === "/privacy") {
    return (
      <>
        {notice && (
          <div className="fixed top-2 inset-x-2 z-50 mx-auto max-w-[430px] rounded-xl bg-primary text-primary-foreground text-sm px-4 py-3 shadow" onClick={() => setNotice("")}>
            {notice}
          </div>
        )}
        {children}
      </>
    );
  }

  if (status === "checking") {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-background">
        <Loader2 className="w-7 h-7 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background" dir={isAr ? "rtl" : "ltr"}>
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-100">
        <div className="mx-auto max-w-[430px] flex items-center gap-2 px-4 h-14"><Logo /></div>
      </header>
      <div className="mx-auto max-w-[430px] px-4 pt-4 pb-40">
        <h1 className="text-xl font-bold text-slate-900">{isAr ? "الخصوصية والموافقات" : "Your privacy choices"}</h1>
        <p className="text-sm text-slate-500 mt-1 leading-relaxed">
          {isAr
            ? "يرجى مراجعة كل بند على حدة. البنود المطلوبة ضرورية لاستخدام Biomira، ويمكنك سحب أي موافقة لاحقاً من الإعدادات > الخصوصية والموافقات."
            : "Please review each item separately. Required items are needed to use Biomira. You can withdraw any consent later in Settings > Privacy & Consents."}
        </p>
        <MedicalDisclaimer className="mt-3" />
        <div className="mt-4 space-y-3">
          {CONSENTS.map((c) => (
            <div key={c.type} className="bg-white rounded-xl p-3 border border-slate-100">
              {c.ai && (
                <p className="mb-3 rounded-lg bg-slate-50 p-2.5 text-xs leading-relaxed text-slate-600">
                  {isAr ? c.introAr : c.introEn}
                </p>
              )}
              <label className="flex items-start gap-3 cursor-pointer">
                <Checkbox
                  checked={choices[c.type]}
                  onCheckedChange={(v) => setChoices((p) => ({ ...p, [c.type]: Boolean(v) }))}
                  className="mt-0.5"
                  aria-label={c.type}
                />
                <span className="text-sm text-slate-700 leading-relaxed">
                  <span className={`block text-[11px] font-semibold uppercase tracking-wide ${c.required ? "text-rose-500" : "text-slate-400"}`}>
                    {c.required ? (isAr ? "مطلوب" : "Required") : c.ai ? (isAr ? "مطلوب لميزات الذكاء الاصطناعي" : "Needed for AI features") : (isAr ? "اختياري" : "Optional")}
                  </span>
                  {isAr ? c.ar : c.en}{" "}
                  {c.link && (
                    <a href={c.link} target="_blank" rel="noreferrer" className="text-primary underline" onClick={(e) => e.stopPropagation()}>
                      {isAr ? "اقرأ النص" : "Read"}
                    </a>
                  )}
                </span>
              </label>
            </div>
          ))}
        </div>
      </div>
      <div className="fixed bottom-0 inset-x-0 bg-white border-t border-slate-100">
        <div className="mx-auto max-w-[430px] px-4 py-3 space-y-2">
          {error && <p className="text-xs text-rose-500">{error}</p>}
          <Button onClick={handleAccept} disabled={!requiredOk || saving} className="w-full h-11 font-medium">
            {saving ? <Loader2 className="w-4 h-4 me-2 animate-spin" /> : <ShieldCheck className="w-4 h-4 me-2" />}
            {isAr ? "حفظ ومتابعة" : "Save and continue"}
          </Button>
          <button onClick={() => api.auth.logout()} className="w-full text-xs text-slate-400 py-1">
            {isAr ? "تسجيل الخروج" : "Sign out"}
          </button>
        </div>
      </div>
    </div>
  );
}
