import { Activity, CalendarDays, FilePlus2, LayoutDashboard, Sparkles } from "lucide-react";

const ITEMS = [
  { to: "/", label: "Home", Icon: LayoutDashboard },
  { to: "/history", label: "History", Icon: Activity },
  { to: "/add", label: "Add", Icon: FilePlus2, center: true },
  { to: "/calendar", label: "Calendar", Icon: CalendarDays },
  { to: "/ai-insights", label: "Insights", Icon: Sparkles },
];

// Bottom navigation, mirroring the live app (raised centre action).
export default function MockNav({ active = "/" }) {
  return (
    <div className="mt-auto flex h-[58px] shrink-0 items-start justify-around border-t border-slate-100 bg-white px-2 pt-2">
      {ITEMS.map(({ to, label, Icon, center }) => {
        const current = to === active;
        if (center) {
          return (
            <div key={to} className="-mt-6 flex flex-col items-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary shadow-[0_8px_18px_-6px_rgba(0,178,164,0.9)]">
                <Icon className="h-[19px] w-[19px] text-white" />
              </span>
              <span className="mt-1 text-[9px] font-medium text-slate-400">{label}</span>
            </div>
          );
        }
        return (
          <div key={to} className="flex flex-col items-center gap-1 px-1.5">
            <Icon
              className={`h-[18px] w-[18px] ${current ? "text-primary" : "text-slate-400"}`}
              strokeWidth={current ? 2.4 : 2}
            />
            <span
              className={`text-[9px] ${current ? "font-semibold text-primary" : "text-slate-400"}`}
            >
              {label}
            </span>
          </div>
        );
      })}
    </div>
  );
}