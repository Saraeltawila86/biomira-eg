import {
  Bell,
  ChevronRight,
  Crown,
  FileText,
  Globe,
  LogOut,
  Ruler,
  Shield,
} from "lucide-react";
import MockTopBar from "../MockTopBar";
import MockNav from "../MockNav";

const ROWS = [
  { Icon: Globe, label: "Language", value: "English" },
  { Icon: Ruler, label: "Units", value: "Metric" },
  { Icon: Shield, label: "Privacy & security", value: "" },
  { Icon: FileText, label: "Disclaimer & terms", value: "" },
];

export default function SettingsScreen() {
  return (
    <div className="flex h-full flex-col">
      <MockTopBar />
      <div className="flex-1 overflow-hidden px-3.5 pt-3">
        <h1 className="text-[17px] font-bold tracking-tight text-slate-900">Settings</h1>

        <div className="mt-2.5 flex items-center gap-2.5 rounded-2xl border border-slate-100 bg-white p-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-50 text-[12px] font-bold text-primary">
            NA
          </span>
          <div className="flex-1">
            <p className="text-[11px] font-semibold text-slate-900">Nour Ahmed</p>
            <p className="text-[8.5px] text-slate-400">nour@example.com · 34 · Female</p>
          </div>
          <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
        </div>

        <div className="mt-2 flex items-center justify-between rounded-2xl bg-slate-900 p-3">
          <div className="flex items-center gap-2">
            <Crown className="h-4 w-4 text-amber-300" />
            <div>
              <p className="text-[10px] font-semibold text-white">Free trial</p>
              <p className="text-[8.5px] text-white/50">6 days left · then $5 for 2 years</p>
            </div>
          </div>
          <span className="rounded-full bg-primary px-2.5 py-1 text-[8.5px] font-semibold text-white">
            Upgrade
          </span>
        </div>

        <div className="mt-2.5 overflow-hidden rounded-2xl border border-slate-100 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2.5">
            <div className="flex items-center gap-2">
              <Bell className="h-3.5 w-3.5 text-slate-400" />
              <span className="text-[10px] font-medium text-slate-700">Notifications</span>
            </div>
            <span className="flex h-4 w-7 items-center rounded-full bg-primary p-[2px]">
              <span className="ml-auto h-3 w-3 rounded-full bg-white" />
            </span>
          </div>
          {ROWS.map(({ Icon, label, value }) => (
            <div
              key={label}
              className="flex items-center justify-between border-b border-slate-100 px-3 py-2.5 last:border-b-0"
            >
              <div className="flex items-center gap-2">
                <Icon className="h-3.5 w-3.5 text-slate-400" />
                <span className="text-[10px] font-medium text-slate-700">{label}</span>
              </div>
              <div className="flex items-center gap-1.5">
                {value && <span className="text-[9px] text-slate-400">{value}</span>}
                <ChevronRight className="h-3 w-3 text-slate-300" />
              </div>
            </div>
          ))}
        </div>

        <div className="mt-2.5 rounded-2xl border border-slate-100 bg-white px-3 py-2.5">
          <p className="text-[8px] font-semibold uppercase tracking-[0.12em] text-slate-400">Contact</p>
          <p className="mt-1.5 text-[9px] text-slate-600">support@biomira.app</p>
          <p className="text-[9px] text-slate-600">+20 100 000 0000</p>
        </div>

        <div className="mt-2 flex items-center gap-2 rounded-2xl border border-slate-100 bg-white px-3 py-2.5">
          <LogOut className="h-3.5 w-3.5 text-rose-500" />
          <span className="text-[10px] font-medium text-rose-500">Log out</span>
        </div>
      </div>
      <MockNav active="/" />
    </div>
  );
}