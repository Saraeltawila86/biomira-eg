import { useI18n } from "@/lib/i18n";
import { formatResultTime } from "@/lib/resultTime";

export function ContextTag({ value }) {
  const { t } = useI18n();
  if (!value) return null;
  return <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">{t(`context.${value}`)}</span>;
}

export default function ResultMeta({ result, showDate = true, className = "text-xs text-slate-400" }) {
  const { t, lang, formatDate } = useI18n();
  const time = formatResultTime(result, t, lang);
  return (
    <div className={`flex flex-wrap items-center gap-x-1.5 gap-y-1 ${className}`}>
      {showDate && <span>{formatDate(result.test_date, { month: "short", day: "numeric", year: "numeric" })}</span>}
      {showDate && time && <span aria-hidden="true">·</span>}
      {time && <span>{time}</span>}
      <ContextTag value={result.context_tag} />
    </div>
  );
}
