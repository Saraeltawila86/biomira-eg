import { ChevronRight, FileText } from "lucide-react";
import { useI18n } from "@/lib/i18n";

/** Dashboard summary card: how many lab reports this user has uploaded. */
export default function ReportCounter({ count = 0, onClick }) {
  const { t } = useI18n();
  return (
    <button
      onClick={onClick}
      className="w-full bg-white rounded-2xl p-4 flex items-center gap-3 text-start"
    >
      <span className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
        <FileText className="w-5 h-5 text-primary" />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-semibold text-slate-900">{t("reports.uploaded")}</span>
        <span className="block text-xs text-slate-400 mt-0.5">{t("reports.tapToView")}</span>
      </span>
      <span className="text-2xl font-bold text-slate-900 tabular-nums">{count}</span>
      <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
    </button>
  );
}