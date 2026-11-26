import { Lock, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Confirms the plan and exact amount before handing over to XPay's secure page, which collects the payment details. */
export default function CheckoutDialog({ open, onClose, onConfirm, busy = false, error = "", planTitle, billedNote, labels, allowances = [], allowanceNote }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/40" onClick={busy ? undefined : onClose} />
      <div className="relative bg-card text-card-foreground rounded-2xl p-5 w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <h2 className="font-bold text-heading">{labels.title}</h2>
        <p className="text-sm text-muted-foreground mt-1">{planTitle}</p>

        <ul className="mt-3 space-y-1 text-sm font-medium">
          {allowances.map((allowance) => <li key={allowance}>{allowance}</li>)}
        </ul>
        {allowanceNote && <p className="mt-2 text-xs text-muted-foreground leading-relaxed">{allowanceNote}</p>}

        <div className="mt-4 flex items-start gap-2 rounded-xl bg-muted px-3 py-2.5 text-[11px] text-muted-foreground">
          <Lock className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <span>
            {billedNote} {labels.secureNote}
          </span>
        </div>

        {error && <p className="text-sm text-destructive mt-3">{error}</p>}

        <div className="mt-5 flex gap-2">
          <Button
            variant="outline"
            onClick={onClose}
            disabled={busy}
            className="flex-1 h-12 rounded-xl"
          >
            {labels.cancel}
          </Button>
          <Button
            onClick={() => onConfirm()}
            disabled={busy}
            className="flex-1 h-12 rounded-xl font-semibold"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            {labels.payNow}
          </Button>
        </div>
      </div>
    </div>
  );
}
