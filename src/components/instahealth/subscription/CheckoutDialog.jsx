import { Lock, Loader2 } from "lucide-react";

/** Confirms the plan and exact amount before handing over to XPay's secure page, which collects the payment details. */
export default function CheckoutDialog({ open, onClose, onConfirm, busy = false, error = "", planTitle, billedNote, labels }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/40" onClick={busy ? undefined : onClose} />
      <div className="relative bg-white rounded-2xl p-5 w-full max-w-sm">
        <h2 className="font-bold text-slate-900">{labels.title}</h2>
        <p className="text-sm text-slate-600 mt-1">{planTitle}</p>

        <div className="mt-4 flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-[11px] text-slate-500">
          <Lock className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <span>
            {billedNote} {labels.secureNote}
          </span>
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
            onClick={() => onConfirm()}
            disabled={busy}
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
