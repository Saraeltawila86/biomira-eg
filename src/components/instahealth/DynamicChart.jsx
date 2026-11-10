import { useState } from "react";

export default function DynamicChart({ counts, total, label, legendItems }) {
  const [mode, setMode] = useState("donut");
  const colorOf = (key) => legendItems.find(l => l.key === key)?.color || "#e2e8f0";
  const keys = ["OPTIMAL", "SLIGHTLY_OUTSIDE", "NEEDS_ATTENTION", "NOT_TESTED"];
  const r = 49;
  const C = 2 * Math.PI * r;

  let offset = 0;
  const segments = keys.map(key => {
    const count = counts[key] || 0;
    const pct = total ? count / total : 0;
    const len = pct * C;
    const seg = { key, color: colorOf(key), len, offset };
    offset += len;
    return seg;
  });

  return (
    <div className="w-full">
      <div className="flex items-center gap-4 w-full">
        {/* Legend */}
        <div className="grid gap-3 flex-1">
          {legendItems.map(s => (
            <div key={s.key} className="grid items-center gap-2 text-[11px] text-slate-500" style={{ gridTemplateColumns: "8px 1fr auto" }}>
              <span className="w-1.5 h-1.5 rounded-full" style={{ background: s.color }} />
              <strong className="text-xs text-slate-700" style={{ fontWeight: 650 }}>{counts[s.key]}</strong>
              <span>{s.label}</span>
            </div>
          ))}
        </div>

        {/* Ring + toggle */}
        <div className="flex flex-col items-center shrink-0">
          <div className="relative w-[120px] h-[120px]" style={{ animation: "turn 1.2s cubic-bezier(0.2,0.75,0.25,1) both" }}>
            <svg className="w-full h-full" viewBox="0 0 120 120">
              <circle cx="60" cy="60" r={r} fill="none" stroke="#e7edf0" strokeWidth="13" />
              {total > 0 && segments.map(s => {
                if (s.len === 0) return null;
                return (
                  <circle
                    key={s.key}
                    cx="60"
                    cy="60"
                    r={r}
                    fill="none"
                    stroke={s.color}
                    strokeWidth="13"
                    strokeDasharray={`${s.len} ${C - s.len}`}
                    strokeDashoffset={-s.offset}
                    strokeLinecap="round"
                    transform="rotate(-90 60 60)"
                  />
                );
              })}
              {mode === "donut" && <circle cx="60" cy="60" r={r * 0.55} fill="#ffffff" />}
            </svg>
            {mode === "donut" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[21px] font-bold text-slate-800 leading-none">{total}</span>
                <span className="text-[7px] tracking-[0.1em] text-slate-500 font-medium mt-0.5">{label}</span>
              </div>
            )}
          </div>

          {/* Toggle */}
          <div className="flex items-center justify-center gap-[9px] mt-2.5 text-[9px] tracking-[0.12em] font-semibold text-slate-500">
            <span className={mode === "pie" ? "text-slate-700" : "text-slate-400"}>PIE</span>
            <button
              onClick={() => setMode(mode === "pie" ? "donut" : "pie")}
              className="w-[29px] h-[15px] border border-slate-300 rounded-[20px] p-[2px] box-border"
            >
              <span
                className="block w-[9px] h-[9px] rounded-full bg-slate-800"
                style={{ marginLeft: mode === "pie" ? "0px" : "13px" }}
              />
            </button>
            <span className={mode === "donut" ? "text-slate-700" : "text-slate-400"}>DONUT</span>
          </div>
        </div>
      </div>
    </div>
  );
}