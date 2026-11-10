export const MIN_AGE = 18;

/** Whole years between a date of birth and today, or null when the date is invalid. */
export function ageFromDob(dob) {
  if (!dob) return null;
  const birth = new Date(`${String(dob).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) age -= 1;
  return age >= 0 ? age : null;
}

/** Latest date of birth that still satisfies the minimum age (for date inputs). */
export function latestDob() {
  const d = new Date();
  d.setFullYear(d.getFullYear() - MIN_AGE);
  return d.toISOString().slice(0, 10);
}

/** A user only gets past the profile gate with both a valid 18+ date of birth and a gender. */
export function isProfileComplete(user) {
  const age = ageFromDob(user?.date_of_birth);
  const genderOk = user?.gender === "male" || user?.gender === "female";
  return Boolean(age !== null && age >= MIN_AGE && genderOk);
}

/** Returns a translation key describing the problem, or null when the entry is valid. */
export function profileError(dob, gender) {
  if (!dob || !gender) return "profile.errRequired";
  const age = ageFromDob(dob);
  if (age === null) return "profile.errDate";
  if (age < MIN_AGE) return "profile.errUnder18";
  return null;
}

export function genderOptions(t) {
  return [
    { value: "male", label: t("profile.male") },
    { value: "female", label: t("profile.female") }
  ];
}