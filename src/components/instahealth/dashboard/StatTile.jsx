export default function StatTile({ label, value, sublabel, progress, accent = "#6366F1", onClick }) {
  const Comp = onClick ? "button" : "div";
  return (
    <Comp
      {...(onClick ? { onClick } : {})}
      className={`bg-white rounded-2xl border border-slate-200 p-3 shadow-sm text-left w-full ${onClick ? "hover:bg-slate-50 transition cursor-pointer active:scale-[0.98]" : ""}`}
    >
      <p className="text-[11px] text-slate-500 font-medium">{label}</p>
      <div className="flex items-baseline gap-1 mt-1">
        <span className="text-xl font-bold text-slate-900 leading-none">{value}</span>
        {sublabel && <span className="text-[11px] text-slate-400">— {sublabel}</span>}
      </div>
      {progress != null && (
        <div className="mt-2 h-1.5 rounded-full bg-slate-100 overflow-hidden">
          <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(progress, 100)}%`, background: accent }} />
        </div>
      )}
    </Comp>
  );
}