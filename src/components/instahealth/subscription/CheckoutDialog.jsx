import { useEffect, useState } from "react";
import { Lock, Loader2 } from "lucide-react";

/**
 * Collects the details XPay needs to bill a card. Hardcoded billing data gets
 * real transactions declined, so the name and phone are always asked for.
 */
export default function CheckoutDialog({
  open,
  onClose,
  onConfirm,
  busy = false,
  error = "",
  planTitle,
  billedNote,
  defaultName = "",
  labels
}) {
  const [name, setName] = useState(defaultName || "");
  const [phone, setPhone] = useState("");

  useEffect(() => {
    if (open) setName(defaultName || "");
  }, [open, defaultName]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={busy ? undefined : onClose} />
      <div className="relative bg-white rounded-2xl p-5 w-full max-w-sm">
        <h2 className="font-bold text-slate-900">{labels.title}</h2>
        <p className="text-xs text-slate-400 mt-1">{planTitle}</p>

        <label className="block text-xs font-medium text-slate-500 mt-4">{labels.name}</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={labels.namePlaceholder}
          className="mt-1 w-full h-11 px-3 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/30"
        />

        <label className="block text-xs font-medium text-slate-500 mt-3">{labels.phone}</label>
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          inputMode="tel"
          dir="ltr"
          placeholder={labels.phonePlaceholder}
          className="mt-1 w-full h-11 px-3 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
        <p className="text-[11px] text-slate-400 mt-1.5">{labels.phoneHint}</p>

        <div className="mt-4 flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-[11px] text-slate-500">
          <Lock className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <span>{billedNote}</span>
        </div>

        {error && <p className="text-sm text-rose-500 mt-3">{error}</p>}

        <div className="mt-5 flex gap-2">
          <button
            onClick={onClose}
            disabled={busy}
            className="flex-1 py-3 rounded-xl border border-slate-200 text-slate-600 font-medium text-sm disabled:opacity-50"
          >
            {labels.cancel}
          </button>
          <button
            onClick={() => onConfirm({ name, phone })}
            disabled={busy || !name.trim() || !phone.trim()}
            className="flex-1 py-3 rounded-xl bg-primary text-white font-semibold text-sm disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            {labels.payNow}
          </button>
        </div>
      </div>
    </div>
  );
}