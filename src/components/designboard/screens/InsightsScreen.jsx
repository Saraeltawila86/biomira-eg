import MockTopBar from "../MockTopBar";
import MockNav from "../MockNav";

const STATS = [
  { label: "Tested", value: "19/20" },
  { label: "Normal", value: "16" },
  { label: "Outside", value: "3" },
];

const SECTIONS = [
  {
    title: "Overview",
    body: "Nineteen of your twenty supported markers have a result in the last year. Most values sit inside their reference range; vitamin D and LDL are the two that need a conversation at your next visit.",
  },
  {
    title: "Key findings",
    body: "Vitamin D has fallen across three readings (34 → 29 → 24 → 18 ng/mL). LDL is 8 mg/dL above the printed upper limit, inside the 25% tolerance band.",
  },
  {
    title: "Trends",
    body: "Lipids improved between May and September, while nutrients moved the other way. Fasting glucose has stayed stable across all four reports.",
  },
  {
    title: "Questions for your doctor",
    body: "Is a vitamin D supplement appropriate for me? Should we re-test lipids after three months instead of six?",
  },
];

export default function InsightsScreen() {
  return (
    <div className="flex h-full flex-col">
      <MockTopBar />
      <div className="flex-1 overflow-hidden px-3.5 pt-3">
        <h1 className="text-[17px] font-bold tracking-tight text-slate-900">
          Personalized insights
        </h1>
        <p className="mt-0.5 text-[9.5px] text-slate-400">Generated 10 Nov 2026 · 09:24</p>

        <div className="mt-2.5 grid grid-cols-3 gap-2">
          {STATS.map((s) => (
            <div key={s.label} className="rounded-xl border border-slate-100 bg-white px-2 py-1.5">
              <p className="text-[8.5px] text-slate-400">{s.label}</p>
              <p className="text-[13px] font-bold leading-tight text-slate-900">{s.value}</p>
            </div>
          ))}
        </div>

        <div className="mt-2 space-y-2">
          {SECTIONS.map((s) => (
            <div key={s.title} className="rounded-xl border border-slate-100 bg-white p-2.5">
              <p className="text-[10.5px] font-semibold text-slate-900">{s.title}</p>
              <p className="mt-1 text-[9px] leading-relaxed text-slate-600">{s.body}</p>
            </div>
          ))}
        </div>

        <div className="mt-2 flex items-center justify-between rounded-xl bg-slate-900 px-2.5 py-2">
          <p className="text-[9px] font-medium text-white/70">Data changed? Refresh the analysis</p>
          <span className="rounded-full bg-primary px-2.5 py-1 text-[8.5px] font-semibold text-white">
            Refresh
          </span>
        </div>

        <p className="mt-2 px-0.5 text-[7.5px] leading-relaxed text-slate-400">
          AI-generated content may contain mistakes. It is not medical advice. Please verify with your
          doctor.
        </p>
      </div>
      <MockNav active="/ai-insights" />
    </div>
  );
}