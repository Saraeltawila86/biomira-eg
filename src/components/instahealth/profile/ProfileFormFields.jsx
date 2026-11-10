import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { latestDob } from "@/lib/profile";
import { useI18n } from "@/lib/i18n";

/** Date of birth + gender, shared by sign-up, the profile gate and Settings. */
export default function ProfileFormFields({ dob, gender, onDob, onGender, disabled = false }) {
  const { t } = useI18n();

  const options = [
    { value: "male", key: "profile.male" },
    { value: "female", key: "profile.female" }
  ];

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="dob" className="text-sm font-medium text-slate-700">
          {t("profile.dob")}
        </Label>
        <Input
          id="dob"
          type="date"
          max={latestDob()}
          value={dob}
          disabled={disabled}
          onChange={(e) => onDob(e.target.value)}
          className="h-12"
          required
        />
      </div>

      <div className="space-y-2">
        <Label className="text-sm font-medium text-slate-700">{t("profile.gender")}</Label>
        <div className="grid grid-cols-2 gap-2">
          {options.map(({ value, key }) => {
            const active = gender === value;
            return (
              <button
                key={value}
                type="button"
                disabled={disabled}
                onClick={() => onGender(value)}
                className={`py-3 rounded-xl border text-sm font-medium transition ${
                  active
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-slate-200 bg-white text-slate-600"
                }`}
              >
                {t(key)}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}