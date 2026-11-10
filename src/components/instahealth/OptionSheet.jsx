import { Check } from "lucide-react";

export default function OptionSheet({ open, title, options, value, onSelect, onClose, t }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" onClick={onClose}>
      <div className="absolute inset-0 bg-black/40" />
      <div
        className="relative w-full max-w-[430px] bg-white rounded-t-3xl p-5 pb-8 animate-in slide-in-from-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 bg-slate-200 rounded-full mx-auto mb-4" />
        <h3 className="font-bold text-slate-900 text-lg mb-3">{title}</h3>
        <div className="space-y-2">
          {options.map((opt) => (
            <button
              key={opt.value}
              onClick={() => onSelect(opt.value)}
              className="w-full flex items-center justify-between px-4 py-3.5 rounded-xl border border-slate-200 hover:bg-slate-50"
            >
              <span className={`text-sm font-medium ${value === opt.value ? "text-primary" : "text-slate-700"}`}>{opt.label}</span>
              {value === opt.value && <Check className="w-5 h-5 text-primary" />}
            </button>
          ))}
        </div>
        <button onClick={onClose} className="w-full mt-4 py-3 rounded-xl bg-slate-100 text-slate-600 font-medium">
          {t("settings.cancel")}
        </button>
      </div>
    </div>
  );
}