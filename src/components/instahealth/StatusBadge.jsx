import { useI18n } from "@/lib/i18n";
import { STATUS_STYLES } from "@/lib/healthUtils";

export default function StatusBadge({ status }) {
  const { t } = useI18n();
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${STATUS_STYLES[status] || "bg-slate-100 text-slate-600"}`}>
      {t(`status.${status}`)}
    </span>
  );
}