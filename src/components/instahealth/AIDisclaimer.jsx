import { Info } from "lucide-react";
import { useI18n } from "@/lib/i18n";

/** Shown wherever AI-generated content appears (insights, summaries, values). */
export default function AIDisclaimer({ className = "" }) {
  const { t } = useI18n();
  return (
    <div
      className={`flex items-start gap-2 rounded-xl bg-slate-50 border border-slate-100 px-3 py-2.5 text-[11px] leading-relaxed text-slate-500 ${className}`}
    >
      <Info className="w-3.5 h-3.5 mt-0.5 shrink-0 text-slate-400" />
      <span>{t("ai.disclaimer")}</span>
    </div>
  );
}