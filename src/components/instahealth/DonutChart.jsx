export default function DonutChart({ counts, total, label }) {
  const colors = {
    OPTIMAL: "#10b981",
    SLIGHTLY_OUTSIDE: "#f59e0b",
    NEEDS_ATTENTION: "#ef4444",
    NOT_TESTED: "#3b82f6"
  };
  const keys = ["OPTIMAL", "SLIGHTLY_OUTSIDE", "NEEDS_ATTENTION", "NOT_TESTED"];
  const radius = 52;
  const circumference = 2 * Math.PI * radius;

  let cumulative = 0;
  const segments = keys.map(key => {
    const count = counts[key] || 0;
    const len = total ? (count / total) * circumference : 0;
    const seg = { key, color: colors[key], len, offset: -cumulative };
    cumulative += len;
    return seg;
  });

  return (
    <div className="relative w-32 h-32">
      <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
        <circle cx="60" cy="60" r={radius} fill="none" stroke="#f1f5f9" strokeWidth="10" />
        {segments.map(s => s.len > 0 && (
          <circle
            key={s.key}
            cx="60" cy="60" r={radius}
            fill="none"
            stroke={s.color}
            strokeWidth="10"
            strokeDasharray={`${s.len} ${circumference - s.len}`}
            strokeDashoffset={s.offset}
          />
        ))}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-bold text-slate-900">{total}</span>
        <span className="text-[10px] text-slate-400 font-medium tracking-wide">{label}</span>
      </div>
    </div>
  );
}