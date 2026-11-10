import { formatLimits } from "@/lib/referenceRange";

// Shows where a value sits against its one or two reference limits.
export default function ReferenceRangeBar({ value, refLower, refUpper, unit, status }) {
  if ((refLower == null && refUpper == null) || value == null) return null;

  const low = refLower != null ? Number(refLower) : null;
  const high = refUpper != null ? Number(refUpper) : null;
  const points = [Number(value), low, high].filter((n) => typeof n === "number" && isFinite(n));
  const minV = Math.min(...points);
  const maxV = Math.max(...points);
  const pad = (maxV - minV || Math.abs(maxV) || 1) * 0.25;
  const scaleMin = Math.max(0, minV - pad);
  let scaleMax = maxV + pad;
  if (scaleMax <= scaleMin) scaleMax = scaleMin + 1;

  const pct = (n) => Math.min(100, Math.max(0, ((n - scaleMin) / (scaleMax - scaleMin)) * 100));
  const bandStart = low != null ? pct(low) : 0;
  const bandEnd = high != null ? pct(high) : 100;
  const valuePct = pct(Number(value));

  const dotColor = status === "OPTIMAL" ? "#10b981" : status === "SLIGHTLY_OUTSIDE" ? "#f59e0b" : "#ef4444";
  const fmt = (n) => (n < 10 ? n.toFixed(1) : Math.round(n).toString());

  return (
    <div className="mt-3">
      <div className="relative h-2 rounded-full bg-slate-100">
        <div
          className="absolute h-full rounded-full bg-emerald-200"
          style={{ left: `${bandStart}%`, width: `${Math.max(0, bandEnd - bandStart)}%` }}
        />
        <div
          className="absolute top-1/2 w-3 h-3 rounded-full border-2 border-white shadow-sm"
          style={{ left: `${valuePct}%`, transform: "translate(-50%, -50%)", background: dotColor }}
        />
      </div>
      <div className="flex justify-between mt-1 text-[10px] text-slate-400">
        <span>{fmt(scaleMin)}</span>
        <span className="text-emerald-600 font-medium">Ref: {formatLimits(low, high)} {unit}</span>
        <span>{fmt(scaleMax)}</span>
      </div>
    </div>
  );
}