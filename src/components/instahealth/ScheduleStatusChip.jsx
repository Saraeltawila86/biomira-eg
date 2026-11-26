// Upcoming / Tested / Missed chip for scheduled tests: colour + icon + text, so
// the status never depends on colour alone.
import { AlertCircle, CheckCircle2, Clock } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { fillText } from "@/lib/i18nCatalogue";

export const SCHEDULE_STYLES = {
  UPCOMING: { chip: "bg-sched-upcoming/10 text-sched-upcoming border-sched-upcoming/30", bar: "bg-sched-upcoming", icon: "text-sched-upcoming", Icon: Clock },
  TESTED: { chip: "bg-sched-tested/10 text-sched-tested border-sched-tested/30", bar: "bg-sched-tested", icon: "text-sched-tested", Icon: CheckCircle2 },
  MISSED: { chip: "bg-sched-missed/10 text-sched-missed border-sched-missed/40", bar: "bg-sched-missed", icon: "text-sched-missed", Icon: AlertCircle }
};

export function scheduleLabel(info, t) {
  if (info.partial) return fillText(t("sched.partly"), { done: info.done, total: info.total });
  return t(`sched.${info.status}`);
}

export default function ScheduleStatusChip({ info, label, className = "" }) {
  const { t } = useI18n();
  const style = SCHEDULE_STYLES[info?.status] || SCHEDULE_STYLES.UPCOMING;
  const Icon = style.Icon;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${style.chip} ${className}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      {label || scheduleLabel(info, t)}
    </span>
  );
}
