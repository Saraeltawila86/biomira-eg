import { useEffect, useState } from "react";
import {
  Users,
  UserPlus,
  CreditCard,
  FlaskConical,
  FileText,
  Wallet
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend
} from "recharts";
import PageHeader from "@/components/admin/PageHeader";
import StatCard from "@/components/admin/StatCard";
import Panel from "@/components/admin/Panel";
import { getAnalytics } from "@/lib/adminClient";

const STATUS_COLORS = {
  OPTIMAL: "#059669",
  SLIGHTLY_OUTSIDE: "#EAB308",
  NEEDS_ATTENTION: "#EF4444"
};

const STATUS_LABELS = {
  OPTIMAL: "Optimal",
  SLIGHTLY_OUTSIDE: "Slightly outside",
  NEEDS_ATTENTION: "Needs attention"
};

const EVENT_DOT = {
  user: "#2563EB",
  subscription: "#7C3AED",
  result: "#00B2A4"
};

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getAnalytics()
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  if (error) {
    return (
      <div className="p-6">
        <Panel title="Could not load dashboard">{error}</Panel>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="p-6 flex justify-center py-24">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-[#0B172E] rounded-full animate-spin" />
      </div>
    );
  }

  const { totals, series, statusBreakdown, recent, system } = data;
  const statusTotal = statusBreakdown.reduce((sum, item) => sum + item.value, 0);

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Live overview of your application">
        <span className="text-xs text-slate-500 hidden sm:block">Updates in real time</span>
      </PageHeader>

      <div className="p-4 sm:p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          <StatCard label="Total Users" value={totals.users} Icon={Users} accent="#2563EB" hint={`${totals.newUsers30} new in the last 30 days`} />
          <StatCard label="New Users (30d)" value={totals.newUsers30} Icon={UserPlus} accent="#00B2A4" hint="Registered accounts" />
          <StatCard label="Paid Subscribers" value={totals.paidSubscribers} Icon={CreditCard} accent="#7C3AED" hint={`${totals.trialUsers} on trial`} />
          <StatCard label="Collected Revenue" value={`$${totals.revenue.toLocaleString()}`} Icon={Wallet} accent="#EAB308" hint="Paid transactions" />
          <StatCard label="Test Results" value={totals.results} Icon={FlaskConical} accent="#0EA5A4" hint="All uploaded and manual entries" />
          <StatCard label="Reports Uploaded" value={totals.reports} Icon={FileText} accent="#EF4444" hint="Distinct document files" />
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <Panel title="Activity Overview" subtitle="Results and signups, last 14 days" className="xl:col-span-2">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={series} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F6" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid #E2E8F0" }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line type="monotone" dataKey="results" name="Results" stroke="#00B2A4" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="users" name="New users" stroke="#2563EB" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          <Panel title="Results by Status" subtitle={`${statusTotal} results`}>
            {statusTotal === 0 ? (
              <p className="text-sm text-slate-400 py-10 text-center">No results yet</p>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusBreakdown}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={48}
                      outerRadius={76}
                      paddingAngle={2}
                    >
                      {statusBreakdown.map((entry) => (
                        <Cell key={entry.name} fill={STATUS_COLORS[entry.name] || "#94A3B8"} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value, name) => [value, STATUS_LABELS[name] || name]}
                      contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid #E2E8F0" }}
                    />
                    <Legend
                      formatter={(name) => STATUS_LABELS[name] || name}
                      wrapperStyle={{ fontSize: 11 }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </Panel>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <Panel title="Recent Activity" subtitle="Latest events across the app" className="xl:col-span-2">
            {recent.length === 0 ? (
              <p className="text-sm text-slate-400 py-8 text-center">No activity yet</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {recent.map((event) => (
                  <li key={event.id} className="flex items-start gap-3 py-2.5">
                    <span
                      className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                      style={{ backgroundColor: EVENT_DOT[event.type] || "#94A3B8" }}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-slate-800 truncate">{event.title}</p>
                      {event.detail && <p className="text-xs text-slate-400 truncate">{event.detail}</p>}
                    </div>
                    <span className="text-[11px] text-slate-400 shrink-0">
                      {new Date(event.date).toLocaleDateString()}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="System Status" subtitle="Configuration & data health">
            <ul className="space-y-3">
              {system.map((item) => (
                <li key={item.name} className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm text-slate-800">{item.name}</p>
                    <p className="text-xs text-slate-400 truncate">{item.detail}</p>
                  </div>
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                      item.status === "operational"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {item.status === "operational" ? "Healthy" : "Pending"}
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>
    </>
  );
}