import { Check } from "lucide-react";

export default function PlanCard({
  title,
  subtitle,
  priceLabel,
  originalLabel,
  saveLabel,
  localLabel,
  features = [],
  badge,
  highlighted = false,
  isCurrent = false,
  ctaLabel,
  onCta,
  busy = false
}) {
  return (
    <div
      className={`bg-white rounded-2xl p-5 border-2 ${highlighted ? "border-primary" : "border-transparent"} ${
        highlighted ? "ring-2 ring-primary/20" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-bold text-slate-900">{title}</p>
            {badge && (
              <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-semibold">{badge}</span>
            )}
            {isCurrent && (
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 text-xs font-semibold">{subtitle}</span>
            )}
          </div>

          <div className="mt-2 flex items-end gap-2 flex-wrap">
            <span className="text-2xl font-bold text-slate-900">{priceLabel}</span>
            {originalLabel && <span className="text-sm text-slate-400 line-through">{originalLabel}</span>}
            {saveLabel && (
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 text-[11px] font-semibold">
                {saveLabel}
              </span>
            )}
          </div>
          {localLabel && <p className="text-xs text-slate-400 mt-1">{localLabel}</p>}
        </div>
      </div>

      <ul className="mt-4 space-y-2">
        {features.map((feature) => (
          <li key={feature} className="flex items-center gap-2 text-sm text-slate-600">
            <Check className="w-4 h-4 text-emerald-500 shrink-0" />
            {feature}
          </li>
        ))}
      </ul>

      {ctaLabel && (
        <button
          onClick={onCta}
          disabled={busy}
          className={`w-full mt-4 py-3 rounded-xl font-semibold text-sm disabled:opacity-60 ${
            highlighted ? "bg-primary text-white" : "bg-slate-900 text-white"
          }`}
        >
          {ctaLabel}
        </button>
      )}
    </div>
  );
}