import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "@/lib/router";
import {
  LayoutDashboard,
  Users,
  Palette,
  FileText,
  ListOrdered,
  Eye,
  ArrowLeft,
  Menu,
  X,
  LifeBuoy,
  Ruler,
  CalendarClock,
  ShieldCheck
} from "lucide-react";
import { AdminDraftProvider } from "@/lib/AdminDraftContext";
import { useAppConfig } from "@/lib/AppConfigContext";

const NAV_GROUPS = [
  {
    group: "Main",
    items: [{ to: "/admin", label: "Dashboard", Icon: LayoutDashboard, end: true }]
  },
  {
    group: "Manage",
    items: [
      { to: "/admin/admins", label: "Administrators", Icon: Users },
      { to: "/admin/appearance", label: "Appearance", Icon: Palette },
      { to: "/admin/content", label: "Content & Contact", Icon: FileText },
      { to: "/admin/ranges", label: "Reference Ranges", Icon: Ruler },
      { to: "/admin/retest", label: "Retest Timing", Icon: CalendarClock },
      { to: "/admin/compliance", label: "Security & Compliance", Icon: ShieldCheck },
      { to: "/admin/sections", label: "Sections", Icon: ListOrdered }
    ]
  },
  {
    group: "Publish",
    items: [{ to: "/admin/preview", label: "Preview & Publish", Icon: Eye }]
  }
];

function SidebarBody({ onNavigate }) {
  const { config } = useAppConfig();
  const supportEmail = config.contact?.email;
  const supportHref = supportEmail ? `mailto:${supportEmail}` : "/settings";

  return (
    <div className="flex flex-col h-full">
      <div className="px-5 py-5 border-b border-white/10">
        <div className="flex items-center gap-2">
          <span className="w-8 h-8 rounded-lg bg-[#00B2A4] text-[#0B172E] font-bold flex items-center justify-center text-sm">
            B
          </span>
          <div className="leading-tight">
            <p className="text-sm font-semibold text-white">{config.content?.app_name || "Biomira"}</p>
            <p className="text-[11px] text-white/50">Admin Portal</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.group}>
            <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-wider text-white/35">
              {group.group}
            </p>
            <div className="space-y-1">
              {group.items.map(({ to, label, Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition ${
                      isActive
                        ? "bg-[#00B2A4] text-[#04211f] font-semibold"
                        : "text-white/70 hover:bg-white/5 hover:text-white"
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{label}</span>
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="px-3 pb-4 space-y-1">
        <a
          href={supportHref}
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-white/70 hover:bg-white/5 hover:text-white"
        >
          <LifeBuoy className="w-4 h-4" />
          <span className="flex-1">Contact Support</span>
        </a>
        <Link
          to="/"
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-white/70 hover:bg-white/5 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to app</span>
        </Link>
      </div>
    </div>
  );
}

export default function AdminLayout() {
  const navigate = useNavigate();
  const [drawer, setDrawer] = useState(false);

  return (
    <AdminDraftProvider>
      <div className="min-h-screen bg-[#F9FAFB]">
        <aside className="hidden lg:flex fixed inset-y-0 start-0 w-[250px] bg-[#0B172E] z-30">
          <SidebarBody />
        </aside>

        {drawer && (
          <div className="lg:hidden fixed inset-0 z-40">
            <div className="absolute inset-0 bg-slate-900/50" onClick={() => setDrawer(false)} />
            <div className="absolute inset-y-0 start-0 w-[260px] bg-[#0B172E]">
              <SidebarBody onNavigate={() => setDrawer(false)} />
            </div>
          </div>
        )}

        <div className="lg:ms-[250px] min-h-screen flex flex-col">
          <div className="lg:hidden flex items-center justify-between bg-[#0B172E] px-4 py-3">
            <button onClick={() => setDrawer(!drawer)} className="text-white">
              {drawer ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <p className="text-sm font-semibold text-white">Admin Portal</p>
            <button onClick={() => navigate("/")} className="text-white/70">
              <ArrowLeft className="w-5 h-5" />
            </button>
          </div>
          <main className="flex-1">
            <Outlet />
          </main>
        </div>
      </div>
    </AdminDraftProvider>
  );
}