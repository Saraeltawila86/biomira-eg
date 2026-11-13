import MockTopBar from "../MockTopBar";
import MockNav from "../MockNav";
import StatusPill from "../StatusPill";

const TILES = [
  { label: "Markers tested", value: "19/20", pct: "95%", dot: "bg-indigo-500" },
  { label: "Normal results", value: "16/20", pct: "80%", dot: "bg-emerald-500" },
  { label: "Slightly outside", value: "2/20", pct: "10%", dot: "bg-amber-500" },
  { label: "Needs attention", value: "1/20", pct: "5%", dot: "bg-rose-500" },
];

const CATEGORIES = [
  { name: "Core", tested: "12/12", pct: "100%", bar: "bg-emerald-500" },
  { name: "Lipids", tested: "4/5", pct: "80%", bar: "bg-amber-500" },
  { name: "Nutrients", tested: "3/4", pct: "75%", bar: "bg-rose-500" },
];

const CHIPS = [
  { label: "16 normal", style: "bg-emerald-500/15 text-emerald-200" },
  { label: "2 slightly out", style: "bg-amber-400/15 text-amber-200" },
  { label: "1 attention", style: "bg-rose-400/15 text-rose-200" },
];

export default function DashboardScreen() {
  return (
    <div className="flex h-full flex-col">
      <MockTopBar />
      <div className="flex-1 overflow-hidden px-3.5 pt-3">
        <p className="text-[9px] font-medium uppercase tracking-[0.14em] text-slate-400">
          Tuesday, 10 November
        </p>
        <h1 className="mt-0.5 text-[19px] font-bold leading-tight tracking-tight text-slate-900">
          Good evening, Nour
        </h1>

        <div className="mt-3 rounded-2xl bg-slate-900 p-3.5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[9px] font-medium uppercase tracking-[0.14em] text-white/50">
                Health score
              </p>
              <p className="mt-0.5 text-[30px] font-bold leading-none text-white">
                82<span className="text-[13px] font-medium text-white/40">/100</span>
              </p>
            </div>
            <span className="rounded-full bg-white/10 px-2 py-1 text-[9px] font-semibold text-white">
              +4 vs last report
            </span>
          </div>
          <div className="mt-3 flex gap-1.5">
            {CHIPS.map((c) => (
              <span
                key={c.label}
                className={`rounded-full px-2 py-[3px] text-[8.5px] font-semibold ${c.style}`}
              >
                {c.label}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-2">
          {TILES.map((t) => (
            <div key={t.label} className="rounded-xl border border-slate-100 bg-white p-2.5">
              <p className="text-[9px] text-slate-500">{t.label}</p>
              <div className="mt-0.5 flex items-baseline justify-between">
                <p className="text-[15px] font-bold leading-none text-slate-900">{t.value}</p>
                <span className={`h-1.5 w-1.5 rounded-full ${t.dot}`} />
              </div>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-slate-100">
                <div className={`h-full rounded-full ${t.dot}`} style={{ width: t.pct }} />
              </div>
            </div>
          ))}
        </div>

        <p className="mt-3 px-0.5 text-[11px] font-semibold text-slate-900">Status by category</p>
        <div className="mt-1.5 grid grid-cols-3 gap-2">
          {CATEGORIES.map((c) => (
            <div key={c.name} className="rounded-xl border border-slate-100 bg-white p-2.5">
              <p className="text-[9px] font-medium text-category-label">{c.name}</p>
              <p className="mt-0.5 text-[13px] font-bold leading-none text-slate-900">{c.tested}</p>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-slate-100">
                <div className={`h-full rounded-full ${c.bar}`} style={{ width: c.pct }} />
              </div>
            </div>
          ))}
        </div>

        <p className="mt-3 px-0.5 text-[11px] font-semibold text-slate-900">Priority focus</p>
        <div className="mt-1.5 space-y-1.5">
          <div className="flex items-center justify-between rounded-xl border border-rose-100 bg-rose-50/40 px-2.5 py-2">
            <div>
              <p className="text-[10.5px] font-semibold text-slate-900">Vitamin D</p>
              <p className="text-[9px] text-slate-500">18 ng/mL · ref 30–100</p>
            </div>
            <StatusPill status="NEEDS_ATTENTION" />
          </div>
          <div className="flex items-center justify-between rounded-xl border border-amber-100 bg-amber-50/40 px-2.5 py-2">
            <div>
              <p className="text-[10.5px] font-semibold text-slate-900">LDL Cholesterol</p>
              <p className="text-[9px] text-slate-500">138 mg/dL · ref &lt;130</p>
            </div>
            <StatusPill status="SLIGHTLY_OUTSIDE" />
          </div>
        </div>
      </div>
      <MockNav active="/" />
    </div>
  );
}