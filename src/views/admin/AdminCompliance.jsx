import { useEffect, useState } from "react";
import PageHeader from "@/components/admin/PageHeader";
import Panel from "@/components/admin/Panel";
import { api } from "@/api/client";

const BREACH_STEPS = [
  "Record when and how the breach was discovered.",
  "Contain it: revoke keys, sign out affected accounts, close the gap.",
  "Record which data and how many members are affected (no health values in notes).",
  "Notify the data protection regulator within 72 hours where required.",
  "Notify affected members without undue delay where required, in plain language.",
  "Record all actions taken and lessons learned."
];

export default function AdminCompliance() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ discovered_at: "", affected_data: "", actions_taken: "" });

  const load = () => api.privacy.adminSummary().then(setData).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const today = new Date().toISOString().slice(0, 10);
  const soon = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

  const addIncident = async () => {
    if (!form.discovered_at || !form.affected_data) return;
    await api.privacy.addIncident(form).catch((e) => setError(e.message));
    setForm({ discovered_at: "", affected_data: "", actions_taken: "" });
    load();
  };

  if (error) return <p className="text-sm text-rose-600">{error}</p>;
  if (!data) return <p className="text-sm text-slate-400">Loading…</p>;

  return (
    <div className="space-y-5">
      <PageHeader title="Security & Compliance" subtitle="Counts and technical status only — members' lab values and report files are never shown here." />

      <div className="grid sm:grid-cols-3 gap-3">
        <Panel title="Failed sign-ins (7 days)"><p className="text-2xl font-bold">{data.failed_logins_7d}</p></Panel>
        <Panel title="AI requests (7 days)"><p className="text-2xl font-bold">{data.ai_requests_7d}</p></Panel>
        <Panel title="Pending deletions"><p className="text-2xl font-bold">{data.deletions.length}</p></Panel>
      </div>

      <Panel title="Consent statistics" subtitle="Latest choice per member">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-slate-400"><th>Consent</th><th>Given</th><th>Withdrawn</th></tr></thead>
          <tbody>
            {Object.entries(data.consent_stats).map(([k, v]) => (
              <tr key={k} className="border-t border-slate-100"><td className="py-1.5">{k}</td><td>{v.granted}</td><td>{v.withdrawn}</td></tr>
            ))}
          </tbody>
        </table>
      </Panel>

      <Panel title="Privacy requests" subtitle="Answer within 30 days">
        {data.requests.length === 0 ? <p className="text-sm text-slate-400">No open requests</p> : (
          <div className="space-y-3">
            {data.requests.map((r) => (
              <div key={r.id} className={`rounded-lg border p-3 ${r.due_date <= soon ? "border-rose-300 bg-rose-50" : "border-slate-200"}`}>
                <p className="text-sm font-medium">{r.request_type} · {r.user_email} · due {r.due_date}{r.due_date < today ? " (overdue)" : r.due_date <= soon ? " (due soon)" : ""}</p>
                <p className="text-sm text-slate-600 mt-1 whitespace-pre-wrap">{r.message}</p>
                <div className="mt-2 flex gap-2">
                  {["in_progress", "closed"].map((s) => (
                    <button key={s} className="text-xs px-2 py-1 rounded border border-slate-300" onClick={() => api.privacy.updateRequest(r.id, s, null).then(load)}>
                      Mark {s.replace("_", " ")}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Panel title="Deletion queue">
        {data.deletions.length === 0 ? <p className="text-sm text-slate-400">Empty</p> : (
          <ul className="text-sm space-y-1">
            {data.deletions.map((d) => <li key={d.id}>Requested {d.requested_at.slice(0, 10)} · permanent deletion after {d.purge_after.slice(0, 10)}</li>)}
          </ul>
        )}
      </Panel>

      <Panel title="Breach response checklist">
        <ol className="list-decimal ps-5 text-sm space-y-1 text-slate-700">{BREACH_STEPS.map((s) => <li key={s}>{s}</li>)}</ol>
        <div className="mt-4 grid gap-2">
          <input type="date" className="h-9 rounded border border-slate-200 px-2 text-sm" value={form.discovered_at} onChange={(e) => setForm({ ...form, discovered_at: e.target.value })} />
          <input placeholder="Affected data" className="h-9 rounded border border-slate-200 px-2 text-sm" value={form.affected_data} onChange={(e) => setForm({ ...form, affected_data: e.target.value })} />
          <textarea placeholder="Actions taken" className="rounded border border-slate-200 p-2 text-sm" rows={3} value={form.actions_taken} onChange={(e) => setForm({ ...form, actions_taken: e.target.value })} />
          <button className="h-9 rounded bg-slate-900 text-white text-sm" onClick={addIncident}>Log incident</button>
        </div>
        {data.incidents.length > 0 && (
          <ul className="mt-4 text-sm space-y-1">
            {data.incidents.map((i) => <li key={i.id}>{i.discovered_at} · {i.affected_data}{i.actions_taken ? ` · ${i.actions_taken}` : ""}</li>)}
          </ul>
        )}
      </Panel>
    </div>
  );
}
