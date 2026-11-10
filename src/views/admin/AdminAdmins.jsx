import { useEffect, useState } from "react";
import { Plus, Trash2, Pencil, ShieldCheck, X } from "lucide-react";
import PageHeader from "@/components/admin/PageHeader";
import Panel from "@/components/admin/Panel";
import { useToast } from "@/components/ui/use-toast";
import { adminSession, listAdmins, saveAdmin, deleteAdmin } from "@/lib/adminClient";

const EMPTY = { id: "", email: "", role: "admin", status: "active", note: "" };

const inputClass =
  "w-full h-10 rounded-lg border border-slate-200 px-3 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#00B2A4]/30";

export default function AdminAdmins() {
  const { toast } = useToast();
  const [session, setSession] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      const [sessionData, listData] = await Promise.all([adminSession(), listAdmins()]);
      setSession(sessionData);
      setAccounts(listData.accounts || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await saveAdmin(form);
      setForm(null);
      await load();
      toast({ title: "Administrator saved" });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (account) => {
    setBusy(true);
    setError("");
    try {
      await deleteAdmin(account.id);
      await load();
      toast({ title: "Administrator removed" });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const isOwner = session?.access === "owner";

  return (
    <>
      <PageHeader title="Administrators" subtitle="Who can open the Admin Portal">
        <button
          onClick={() => setForm({ ...EMPTY })}
          disabled={!isOwner}
          className="inline-flex items-center gap-2 h-9 px-3 rounded-lg bg-[#0B172E] text-white text-sm font-semibold disabled:opacity-40"
        >
          <Plus className="w-4 h-4" /> Add administrator
        </button>
      </PageHeader>

      <div className="p-4 sm:p-6 space-y-4">
        {!isOwner && !loading && (
          <div className="bg-amber-50 border border-amber-200 text-amber-800 text-sm rounded-lg px-4 py-3">
            Only the main administrator can add or remove administrator accounts.
          </div>
        )}
        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 text-sm rounded-lg px-4 py-3">{error}</div>
        )}

        {form && (
          <Panel
            title={form.id ? "Edit administrator" : "New administrator"}
            action={
              <button onClick={() => setForm(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            }
          >
            <form onSubmit={save} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="sm:col-span-2">
                <span className="text-xs font-medium text-slate-500">Email address</span>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className={`${inputClass} mt-1`}
                  placeholder="name@example.com"
                />
              </label>
              <label>
                <span className="text-xs font-medium text-slate-500">Role</span>
                <select
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                  className={`${inputClass} mt-1`}
                >
                  <option value="admin">Administrator</option>
                  <option value="owner">Main administrator</option>
                </select>
              </label>
              <label>
                <span className="text-xs font-medium text-slate-500">Status</span>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className={`${inputClass} mt-1`}
                >
                  <option value="active">Active</option>
                  <option value="disabled">Disabled</option>
                </select>
              </label>
              <label className="sm:col-span-2">
                <span className="text-xs font-medium text-slate-500">Note (optional)</span>
                <input
                  value={form.note}
                  onChange={(e) => setForm({ ...form, note: e.target.value })}
                  className={`${inputClass} mt-1`}
                  placeholder="Team or responsibility"
                />
              </label>
              <div className="sm:col-span-2 flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setForm(null)}
                  className="h-9 px-3 rounded-lg border border-slate-200 text-sm text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="h-9 px-4 rounded-lg bg-[#00B2A4] text-[#04211f] text-sm font-semibold disabled:opacity-50"
                >
                  {busy ? "Saving…" : "Save administrator"}
                </button>
              </div>
            </form>
          </Panel>
        )}

        <Panel title="Administrator accounts" subtitle={`${accounts.length} account(s)`}>
          {loading ? (
            <p className="text-sm text-slate-400 py-6 text-center">Loading…</p>
          ) : accounts.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">No administrator accounts yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-400 border-b border-slate-100">
                    <th className="py-2 pr-3 font-medium">Email</th>
                    <th className="py-2 pr-3 font-medium">Role</th>
                    <th className="py-2 pr-3 font-medium">Status</th>
                    <th className="py-2 pr-3 font-medium hidden sm:table-cell">Note</th>
                    <th className="py-2 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {accounts.map((account) => (
                    <tr key={account.id}>
                      <td className="py-3 pr-3 text-slate-800 break-all">{account.email}</td>
                      <td className="py-3 pr-3">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full">
                          {account.role === "owner" && <ShieldCheck className="w-3 h-3" />}
                          {account.role === "owner" ? "Main admin" : "Admin"}
                        </span>
                      </td>
                      <td className="py-3 pr-3">
                        <span
                          className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                            account.status === "active"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {account.status === "active" ? "Active" : "Disabled"}
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-slate-500 hidden sm:table-cell">{account.note}</td>
                      <td className="py-3 text-right whitespace-nowrap">
                        <button
                          onClick={() =>
                            setForm({
                              id: account.id,
                              email: account.email,
                              role: account.role,
                              status: account.status,
                              note: account.note || ""
                            })
                          }
                          disabled={!isOwner}
                          className="p-1.5 text-slate-500 hover:text-[#0B172E] disabled:opacity-30"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => remove(account)}
                          disabled={!isOwner || busy}
                          className="p-1.5 text-slate-500 hover:text-rose-600 disabled:opacity-30"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <p className="text-xs text-slate-400 px-1">
          An account must exist in the app (registered with that email) before it can sign in. Listed
          administrators get portal access instantly — no code changes needed.
        </p>
      </div>
    </>
  );
}