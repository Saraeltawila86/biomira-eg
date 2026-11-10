import MockTopBar from "../MockTopBar";
import StatusPill from "../StatusPill";

const TREND = [
  { date: "May", value: 34 },
  { date: "Jul", value: 29 },
  { date: "Sep", value: 24 },
  { date: "Nov", value: 18 },
];

export default function MarkerDetailScreen() {
  return (
    <div className="flex h-full flex-col">
      <MockTopBar back title="Vitamin D" right={<span />} />
      <div className="flex-1 overflow-hidden px-3.5 pt-3">
        <div className="rounded-2xl border border-slate-100 bg-white p-3.5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[9px] text-slate-400">Latest result · 12 Nov 2026</p>
              <p className="mt-1 flex items-baseline gap-1.5">
                <span className="text-[32px] font-bold leading-none text-slate-900">18</span>
                <span className="text-[11px] text-slate-400">ng/mL</span>
              </p>
            </div>
            <StatusPill status="NEEDS_ATTENTION" />
          </div>

          <div className="relative mt-4 h-2.5 rounded-full bg-slate-100">
            <div className="absolute inset-y-0 left-[30%] w-[40%] rounded-full bg-emerald-100" />
            <div className="absolute -top-1 left-[16%] h-[18px] w-[3px] rounded-full bg-rose-500" />
          </div>
          <div className="mt-1.5 flex justify-between text-[8.5px] text-slate-400">
            <span>0</span>
            <span className="font-semibold text-emerald-600">30 – 100 normal</span>
            <span>150</span>
          </div>

          <p className="mt-2.5 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[9px] font-medium text-rose-700">
            40% below the reference range · needs attention
          </p>
        </div>

        <p className="mt-3 px-0.5 text-[11px] font-semibold text-slate-900">Trend</p>
        <div className="mt-1.5 rounded-xl border border-slate-100 bg-white p-3">
          <svg viewBox="0 0 300 96" className="h-[96px] w-full">
            <rect x="0" y="26" width="300" height="34" fill="#ecfdf5" />
            <line x1="0" y1="26" x2="300" y2="26" stroke="#a7f3d0" strokeWidth="1" />
            <line x1="0" y1="60" x2="300" y2="60" stroke="#a7f3d0" strokeWidth="1" />
            <polyline
              fill="none"
              stroke="#00b2a4"
              strokeWidth="2.5"
              strokeLinecap="round"
              points="18,78 100,70 182,54 264,34"
            />
            <circle cx="18" cy="78" r="4" fill="#f43f5e" />
            <circle cx="100" cy="70" r="4" fill="#f59e0b" />
            <circle cx="182" cy="54" r="4" fill="#10b981" />
            <circle cx="264" cy="34" r="4" fill="#10b981" />
          </svg>
          <div className="mt-1 flex justify-between px-1 text-[8.5px] text-slate-400">
            {TREND.map((t) => (
              <span key={t.date}>{t.date}</span>
            ))}
          </div>
        </div>

        <div className="mt-2.5 rounded-xl border border-indigo-100 bg-indigo-50/60 p-3">
          <p className="flex items-center gap-1 text-[10px] font-semibold text-indigo-900">
            AI health insight
          </p>
          <p className="mt-1 text-[9px] leading-relaxed text-slate-600">
            Your vitamin D fell for the third result in a row. Levels under 30 ng/mL are common in
            low-sunlight months; this is educational information, not a diagnosis.
          </p>
          <p className="mt-1.5 text-[8px] text-slate-400">Generated 10 Nov 2026 · cached</p>
        </div>

        <p className="mt-3 px-0.5 text-[11px] font-semibold text-slate-900">Previous results</p>
        <div className="mt-1.5 space-y-1">
          {[
            ["11 Sep 2026", "24 ng/mL", "SLIGHTLY_OUTSIDE"],
            ["08 Jul 2026", "29 ng/mL", "OPTIMAL"],
          ].map(([date, value, status]) => (
            <div
              key={date}
              className="flex items-center justify-between rounded-lg border border-slate-100 bg-white px-2.5 py-1.5"
            >
              <span className="text-[9px] text-slate-500">{date}</span>
              <span className="text-[10px] font-semibold text-slate-900">{value}</span>
              <StatusPill status={status} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}