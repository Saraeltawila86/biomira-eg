import { getMarkerIcon } from "@/lib/healthUtils";

export default function MarkerIcon({ name, size = "md" }) {
  const { Icon, bg, color } = getMarkerIcon(name);
  const dims = size === "lg" ? "w-12 h-12" : "w-10 h-10";
  const iconSize = size === "lg" ? "w-6 h-6" : "w-5 h-5";
  return (
    <span className={`${dims} rounded-full ${bg} flex items-center justify-center shrink-0`}>
      <Icon className={`${iconSize} ${color}`} strokeWidth={2} />
    </span>
  );
}