import PageHeader from "@/components/admin/PageHeader";
import Panel from "@/components/admin/Panel";
import { useAdminDraft } from "@/lib/AdminDraftContext";

const COLOR_FIELDS = [
  { key: "primary", label: "Primary brand colour", hint: "Buttons, highlights, active states" },
  { key: "accent", label: "Accent colour", hint: "Secondary highlights" },
  { key: "navy", label: "Deep tone", hint: "Dark surfaces and headings" },
  { key: "background", label: "Page background", hint: "App canvas" },
  { key: "surface", label: "Card surface", hint: "Cards, sheets and panels" }
];

export default function AdminAppearance() {
  const { draft, update, saving } = useAdminDraft();

  if (!draft) {
    return (
      <div className="p-6 flex justify-center py-24">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-[#0B172E] rounded-full animate-spin" />
      </div>
    );
  }

  const theme = draft.theme;

  const setTheme = (patch) => update({ theme: { ...theme, ...patch } });

  return (
    <>
      <PageHeader title="Appearance" subtitle="Colours and shape applied across the app">
        <span className="text-xs text-slate-400">{saving ? "Saving…" : "Saved to draft"}</span>
      </PageHeader>

      <div className="p-4 sm:p-6 grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Panel title="Design tokens" subtitle="Changes save automatically" className="xl:col-span-2">
          <div className="space-y-4">
            {COLOR_FIELDS.map((field) => (
              <div key={field.key} className="flex items-center gap-3">
                <input
                  type="color"
                  value={theme[field.key]}
                  onChange={(e) => setTheme({ [field.key]: e.target.value })}
                  className="w-11 h-11 rounded-lg border border-slate-200 bg-white p-1 cursor-pointer"
                  aria-label={field.label}
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800">{field.label}</p>
                  <p className="text-xs text-slate-400">{field.hint}</p>
                </div>
                <input
                  value={theme[field.key]}
                  onChange={(e) => setTheme({ [field.key]: e.target.value })}
                  className="w-28 h-9 rounded-lg border border-slate-200 px-2 text-xs font-mono text-slate-700"
                />
              </div>
            ))}

            <div className="pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-800">Corner radius</p>
                <span className="text-xs text-slate-500">{theme.radius}px</span>
              </div>
              <input
                type="range"
                min="0"
                max="28"
                step="2"
                value={theme.radius}
                onChange={(e) => setTheme({ radius: Number(e.target.value) })}
                className="w-full mt-2 accent-[#00B2A4]"
              />
            </div>
          </div>
        </Panel>

        <Panel title="Live style preview" subtitle="How published tokens render">
          <div className="rounded-xl border border-slate-200 p-4" style={{ background: theme.background }}>
            <div className="rounded-xl p-4" style={{ background: theme.surface, borderRadius: theme.radius }}>
              <p className="text-xs font-semibold" style={{ color: theme.navy }}>
                Health score
              </p>
              <p className="text-2xl font-bold mt-1" style={{ color: theme.navy }}>
                82%
              </p>
              <div className="mt-3 h-2 rounded-full" style={{ background: `${theme.primary}33` }}>
                <div
                  className="h-2 rounded-full"
                  style={{ width: "82%", background: theme.primary, borderRadius: theme.radius }}
                />
              </div>
              <button
                className="w-full mt-4 h-10 text-sm font-semibold"
                style={{
                  background: theme.primary,
                  color: "#ffffff",
                  borderRadius: theme.radius
                }}
              >
                Primary action
              </button>
              <button
                className="w-full mt-2 h-10 text-sm font-semibold border"
                style={{
                  background: theme.surface,
                  color: theme.accent,
                  borderColor: theme.accent,
                  borderRadius: theme.radius
                }}
              >
                Secondary action
              </button>
            </div>
          </div>
          <p className="text-xs text-slate-400 mt-3">
            Publish from Preview & Publish to apply these styles to every user.
          </p>
        </Panel>
      </div>
    </>
  );
}