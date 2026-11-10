import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { api } from "@/api/client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import OptionSheet from "@/components/instahealth/OptionSheet";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/lib/AuthContext";
import { useI18n } from "@/lib/i18n";
import { ageFromDob, genderOptions, latestDob, profileError } from "@/lib/profile";

/** Profile details on the Settings screen: age, date of birth and gender. */
export default function ProfileDetailsCard() {
  const { user, checkUserAuth } = useAuth();
  const { t } = useI18n();
  const { toast } = useToast();
  const [dob, setDob] = useState("");
  const [sheet, setSheet] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const savedDob = user?.date_of_birth ? String(user.date_of_birth).slice(0, 10) : "";

  useEffect(() => {
    setDob(savedDob);
  }, [savedDob]);

  const age = ageFromDob(dob);
  const genderLabel =
    user?.gender === "male"
      ? t("profile.male")
      : user?.gender === "female"
      ? t("profile.female")
      : "—";

  const persist = async (patch) => {
    setSaving(true);
    setError("");
    try {
      await api.auth.updateMe(patch);
      await checkUserAuth();
      toast({ title: t("profile.saved") });
    } catch {
      setError(t("profile.errSave"));
    } finally {
      setSaving(false);
    }
  };

  const commitDob = () => {
    if (!dob || dob === savedDob) return;
    const issue = profileError(dob, user?.gender);
    if (issue) {
      setError(t(issue));
      return;
    }
    persist({ date_of_birth: dob });
  };

  const pickGender = (value) => {
    setSheet(false);
    const issue = profileError(savedDob, value);
    if (issue) {
      setError(t(issue));
      return;
    }
    persist({ gender: value });
  };

  return (
    <>
      <h2 className="mt-6 mb-2 px-1 text-xs font-semibold text-slate-400 uppercase tracking-wide">
        {t("profile.details")}
      </h2>
      <div className="bg-white rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-50">
          <span className="text-sm font-medium text-slate-700">{t("profile.age")}</span>
          <span className="text-sm text-slate-500">
            {age != null ? t("profile.yearsOld").replace("{n}", String(age)) : "—"}
          </span>
        </div>
        <div className="px-4 py-3.5 border-b border-slate-50">
          <Label htmlFor="profile-dob" className="text-sm font-medium text-slate-700">
            {t("profile.dob")}
          </Label>
          <Input
            id="profile-dob"
            type="date"
            max={latestDob()}
            value={dob}
            disabled={saving}
            onChange={(e) => setDob(e.target.value)}
            onBlur={commitDob}
            className="mt-1.5 h-11"
          />
        </div>
        <button
          onClick={() => setSheet(true)}
          className="w-full flex items-center gap-3 px-4 py-3.5 hover:bg-slate-50"
        >
          <span className="flex-1 text-start text-sm font-medium text-slate-700">{t("profile.gender")}</span>
          <span className="text-sm text-slate-500">{saving ? t("profile.saving") : genderLabel}</span>
          <ChevronRight className="w-4 h-4 text-slate-300 rtl:rotate-180" />
        </button>
      </div>
      {error && <p className="text-xs text-rose-500 mt-2 px-1">{error}</p>}
      <p className="text-xs text-slate-400 mt-2 px-1">{t("profile.editHint")}</p>

      <OptionSheet
        open={sheet}
        title={t("profile.gender")}
        value={user?.gender}
        options={genderOptions(t)}
        onSelect={pickGender}
        onClose={() => setSheet(false)}
        t={t}
      />
    </>
  );
}