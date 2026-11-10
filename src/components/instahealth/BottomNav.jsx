import { Link, useLocation } from "@/lib/router";
import { Activity, CalendarDays, FilePlus2, LayoutDashboard, Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n";

const NAV_ITEMS = [
  { to: "/", labelKey: "nav.dashboard", Icon: LayoutDashboard },
  { to: "/history", labelKey: "nav.history", Icon: Activity },
  { to: "/add", labelKey: "nav.add", Icon: FilePlus2, center: true },
  { to: "/calendar", labelKey: "nav.calendar", Icon: CalendarDays },
  { to: "/ai-insights", labelKey: "nav.insights", Icon: Sparkles }
];

export default function BottomNav() {
  const { pathname } = useLocation();
  const { t } = useI18n();
  return (
    <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] bg-white border-t border-slate-100 z-40">
      <div className="flex items-end justify-around px-2 pt-2 pb-3 relative">
        {NAV_ITEMS.map(({ to, labelKey, Icon, center }) => {
          const active = pathname === to;
          const label = t(labelKey);
          if (center) {
            return (
              <Link key={to} to={to} className="flex flex-col items-center -mt-4">
                <span className="w-[42px] h-[42px] rounded-xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/30">
                  <Icon className="w-[21px] h-[21px]" strokeWidth={2.5} />
                </span>
                <span className="text-[11px] font-medium text-slate-500 mt-1">{label}</span>
              </Link>
            );
          }
          return (
            <Link key={to} to={to} className="flex flex-col items-center gap-1 px-2">
              <Icon className={`w-6 h-6 ${active ? "text-primary" : "text-slate-400"}`} strokeWidth={active ? 2.4 : 2} />
              <span className={`text-[11px] ${active ? "text-primary font-semibold" : "text-slate-400"}`}>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}