import MockTopBar from "../MockTopBar";
import StatusPill from "../StatusPill";

const ROWS = [
  {
    name: "Vitamin D",
    note: "Note: Sufficient 30-100 · Insufficient 20-30 · Deficient <20",
    category: "Sufficient",
    value: "18",
    unit: "ng/mL",
    lower: "30",
    upper: "100",
    status: "NEEDS_ATTENTION",
    verify: true,
  },
  {
    name: "Fasting Glucose",
    note: "Note: Normal 70-99 · Prediabetes 100-125",
    category: null,
    value: "92",
    unit: "mg/dL",
    lower: "70",
    upper: "99",
    status: "OPTIMAL",
    verify: false,
  },
  {
    name: "LDL Cholesterol",
    note: "Note: Normal <130 · Borderline 130-159 · High >160",
    category: "Normal",
    value: "138",
    unit: "mg/dL",
    lower: "",
    upper: "130",
    status: "SLIGHTLY_OUTSIDE",
    verify: false,
  },
];

export default function ScanReviewScreen() {
  return (
    <div className="flex h-full flex-col">
      <MockTopBar back title="Review results" right={<span />} />
      <div className="flex-1 overflow-hidden px-3.5 pt-3">
        <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-white px-2.5 py-2">
          <div>
            <p className="text-[9px] text-slate-400">Report date</p>
            <p className="text-[10.5px] font-semibold text-slate-900">12 Nov 2026</p>
          </div>
          <div className="text-right">
            <p className="text-[9px] text-slate-400">Laboratory</p>
            <p className="text-[10.5px] font-semibold text-slate-900">Cairo Lab</p>
          </div>
        </div>

        <div className="mt-2 space-y-2">
          {ROWS.map((r) => (
            <div key={r.name} className="rounded-xl border border-slate-100 bg-white p-2.5">
              <div className="flex items-start justify-between">
                <p className="text-[11px] font-semibold text-slate-900">{r.name}</p>
                {r.verify ? (
                  <span className="rounded-full bg-amber-50 px-2 py-[3px] text-[8px] font-semibold text-amber-700">
                    Please verify
                  </span>
                ) : (
                  <StatusPill status={r.status} />
                )}
              </div>

              <div className="mt-1.5 flex items-baseline gap-1.5">
                <span className="text-[16px] font-bold leading-none text-slate-900">{r.value}</span>
                <span className="text-[9px] text-slate-400">{r.unit}</span>
              </div>

              <div className="mt-2 grid grid-cols-2 gap-1.5">
                <div className="rounded-lg border border-slate-200 px-2 py-1">
                  <p className="text-[8px] text-slate-400">Lower limit</p>
                  <p className="text-[10px] font-semibold text-slate-900">{r.lower || "—"}</p>
                </div>
                <div className="rounded-lg border border-slate-200 px-2 py-1">
                  <p className="text-[8px] text-slate-400">Upper limit</p>
                  <p className="text-[10px] font-semibold text-slate-900">{r.upper || "—"}</p>
                </div>
              </div>

              <p className="mt-1.5 text-[8px] leading-relaxed text-slate-400">{r.note}</p>

              <div className="mt-1.5 flex items-center justify-between">
                <span className="rounded-full bg-slate-100 px-2 py-[3px] text-[8px] font-semibold text-slate-600">
                  {r.category || "Using printed range"}
                </span>
                <StatusPill status={r.status} />
              </div>
            </div>
          ))}
        </div>

        <div className="mt-2 flex items-center gap-2 rounded-xl bg-slate-50 px-2.5 py-2">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          <p className="text-[8px] text-slate-500">
            Normal = inside both limits · Slightly outside = within 25% · Needs attention = beyond
          </p>
        </div>
      </div>

      <div className="shrink-0 border-t border-slate-100 bg-white px-3.5 py-2.5">
        <div className="flex h-9 items-center justify-center rounded-xl bg-primary text-[11px] font-semibold text-white">
          Confirm &amp; save 3 results
        </div>
      </div>
    </div>
  );
}