import MockTopBar from "../MockTopBar";
import MockNav from "../MockNav";
import StatusPill from "../StatusPill";

const TABS = [
  { label: "Core", active: true },
  { label: "Lipids", active: false },
  { label: "Nutrients", active: false },
];

const ROWS = [
  {
    name: "Vitamin D",
    value: "18",
    unit: "ng/mL",
    date: "12 Nov 2026",
    status: "NEEDS_ATTENTION",
    ref: "Sufficient 30–100",
    points: "2,12 24,10 46,16 68,20 90,26",
    stroke: "#e11d48",
  },
  {
    name: "Fasting Glucose",
    value: "92",
    unit: "mg/dL",
    date: "12 Nov 2026",
    status: "OPTIMAL",
    ref: "70–99",
    points: "2,22 24,18 46,20 68,14 90,12",
    stroke: "#059669",
  },
  {
    name: "LDL Cholesterol",
    value: "138",
    unit: "mg/dL",
    date: "12 Nov 2026",
    status: "SLIGHTLY_OUTSIDE",
    ref: "< 130",
    points: "2,14 24,16 46,12 68,17 90,20",
    stroke: "#d97706",
  },
  {
    name: "HDL Cholesterol",
    value: "54",
    unit: "mg/dL",
    date: "12 Nov 2026",
    status: "OPTIMAL",
    ref: "> 40",
    points: "2,16 24,14 46,15 68,11 90,10",
    stroke: "#059669",
  },
];

export default function HistoryScreen() {
  return (
    <div className="flex h-full flex-col">
      <MockTopBar />
      <div className="flex-1 overflow-hidden px-3.5 pt-3">
        <h1 className="text-[17px] font-bold tracking-tight text-slate-900">History</h1>
        <p className="mt-0.5 text-[9.5px] text-slate-400">19 results · 20 supported markers</p>

        <div className="mt-2.5 flex gap-1.5">
          {TABS.map((t) => (
            <span
              key={t.label}
              className={`rounded-full px-3 py-1 text-[9.5px] font-semibold ${
                t.active ? "bg-accent text-category-label" : "border border-slate-200 bg-white text-category-label"
              }`}
            >
              {t.label}
            </span>
          ))}
        </div>

        <div className="mt-2.5 space-y-2">
          {ROWS.map((r) => (
            <div key={r.name} className="rounded-xl border border-slate-100 bg-white p-2.5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[11px] font-semibold text-slate-900">{r.name}</p>
                  <p className="mt-0.5 flex items-baseline gap-1">
                    <span className="text-[17px] font-bold leading-none text-slate-900">{r.value}</span>
                    <span className="text-[9px] text-slate-400">{r.unit}</span>
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <StatusPill status={r.status} />
                  <svg viewBox="0 0 92 30" className="h-6 w-[80px]">
                    <polyline
                      fill="none"
                      stroke={r.stroke}
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={r.points}
                    />
                  </svg>
                </div>
              </div>
              <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-1.5">
                <p className="text-[9px] text-slate-400">{r.date} · ref {r.ref}</p>
                <p className="text-[9px] font-semibold text-primary">Details ›</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-2.5 flex items-center justify-between rounded-xl bg-slate-900 px-3 py-2.5">
          <div>
            <p className="text-[10.5px] font-semibold text-white">Doctor report</p>
            <p className="text-[9px] text-white/50">Last 12 months, print-ready PDF</p>
          </div>
          <span className="rounded-full bg-primary px-2.5 py-1 text-[9px] font-semibold text-white">
            Generate
          </span>
        </div>
      </div>
      <MockNav active="/history" />
    </div>
  );
}