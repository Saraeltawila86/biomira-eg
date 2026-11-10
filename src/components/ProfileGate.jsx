import { useState } from "react";
import { Loader2, ShieldCheck, UserRound } from "lucide-react";
import { api } from "@/api/client";
import { Button } from "@/components/ui/button";
import Logo from "@/components/instahealth/Logo";
import ProfileFormFields from "@/components/instahealth/profile/ProfileFormFields";
import { useAuth } from "@/lib/AuthContext";
import { useI18n } from "@/lib/i18n";
import { isProfileComplete, profileError } from "@/lib/profile";

/**
 * Blocks every signed-in screen until the account has a date of birth (18+) and
 * a gender. Applies to social sign-ups and to older accounts that never saved
 * them; guests browse freely.
 */
export default function ProfileGate({ children }) {
  const { user, isAuthenticated, isLoadingAuth, checkUserAuth } = useAuth();
  const { t } = useI18n();
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const blocked =
    !isLoadingAuth && isAuthenticated && Boolean(user?.id) && !isProfileComplete(user);

  const handleSave = async () => {
    const issue = profileError(dob, gender);
    if (issue) {
      setError(t(issue));
      return;
    }
    setSaving(true);
    setError("");
    try {
      await api.auth.updateMe({ date_of_birth: dob, gender });
      await checkUserAuth();
    } catch {
      setError(t("profile.errSave"));
    } finally {
      setSaving(false);
    }
  };

  if (!blocked) return children;

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-100">
        <div className="mx-auto max-w-[430px] flex items-center gap-2 px-4 h-14">
          <Logo />
        </div>
      </header>

      <div className="mx-auto max-w-[430px] px-4 pt-6 pb-10">
        <span className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center">
          <UserRound className="w-7 h-7 text-primary" />
        </span>
        <h1 className="text-xl font-bold text-slate-900 mt-4">{t("profile.gateTitle")}</h1>
        <p className="text-sm text-slate-500 mt-1 leading-relaxed">{t("profile.gateIntro")}</p>

        <div className="mt-5 bg-white rounded-2xl p-4 space-y-4">
          <div className="space-y-1">
            <p className="text-xs text-slate-400">{t("profile.name")}</p>
            <p className="text-sm font-medium text-slate-900">{user?.full_name || "—"}</p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-slate-400">{t("profile.email")}</p>
            <p className="text-sm font-medium text-slate-900 break-all">{user?.email || "—"}</p>
          </div>

          <ProfileFormFields
            dob={dob}
            gender={gender}
            onDob={setDob}
            onGender={setGender}
            disabled={saving}
          />

          {error && <p className="text-xs text-rose-500 leading-relaxed">{error}</p>}

          <Button onClick={handleSave} disabled={saving} className="w-full h-11 font-medium">
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 me-2 animate-spin" />
                {t("profile.saving")}
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4 me-2" />
                {t("profile.save")}
              </>
            )}
          </Button>
        </div>

        <button
          onClick={() => api.auth.logout()}
          className="w-full text-xs text-slate-400 py-3"
        >
          {t("profile.logout")}
        </button>
      </div>
    </div>
  );
}