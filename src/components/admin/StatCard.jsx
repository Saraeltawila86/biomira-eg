export default function StatCard({ label, value, Icon, accent = "#00B2A4", hint }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500 truncate">{label}</p>
          <p className="text-2xl font-bold text-slate-900 mt-1.5 leading-none">{value}</p>
        </div>
        <span
          className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
          style={{ backgroundColor: `${accent}1a`, color: accent }}
        >
          <Icon className="w-4 h-4" />
        </span>
      </div>
      {hint && <p className="text-xs text-slate-400 mt-3">{hint}</p>}
    </div>
  );
}