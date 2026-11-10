// Decides whether a signed-in user may use the admin portal and at what level:
// "owner" (full control, manages other admins) or "admin". Mirrors the Base44
// rule: a disabled admin account always loses access; an app admin is an owner;
// otherwise an active admin account grants its role.
export type AdminAccount = { email: string; role: string; status: string } | null;

export function resolveAccessLevel(isAppAdmin: boolean, account: AdminAccount): "owner" | "admin" | null {
  if (account && account.status === "disabled") return null;
  if (isAppAdmin) return "owner";
  if (account && account.status === "active") return account.role === "owner" ? "owner" : "admin";
  return null;
}

export function isEmail(value: unknown): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
}
