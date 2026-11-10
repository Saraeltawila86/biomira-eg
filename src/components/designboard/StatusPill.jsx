import { STATUS_LABELS, STATUS_STYLES } from "@/lib/healthUtils";

export default function StatusPill({ status = "OPTIMAL" }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-[3px] text-[9px] font-semibold ${STATUS_STYLES[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}