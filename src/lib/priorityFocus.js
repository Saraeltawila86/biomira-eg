import { resolveLimits } from "@/lib/referenceRange";

const STATUS_RANK = { NEEDS_ATTENTION: 0, SLIGHTLY_OUTSIDE: 1 };

/** Normalized distance beyond the violated limit, so different units can be compared. */
export function priorityDeviation(result, marker) {
  const value = Number(result?.value);
  if (!Number.isFinite(value)) return 0;
  const { lowerLimit, upperLimit } = resolveLimits(result, marker);
  if (lowerLimit != null && value < lowerLimit) {
    return lowerLimit > 0 ? (lowerLimit - value) / lowerLimit : lowerLimit - value;
  }
  if (upperLimit != null && value > upperLimit) {
    return upperLimit !== 0 ? (value - upperLimit) / Math.abs(upperLimit) : value - upperLimit;
  }
  return 0;
}

export function sortPriorityMarkers(items) {
  return [...items].sort((a, b) => {
    const statusDifference = (STATUS_RANK[a.status] ?? 2) - (STATUS_RANK[b.status] ?? 2);
    if (statusDifference) return statusDifference;
    const deviationDifference = priorityDeviation(b.result, b.marker) - priorityDeviation(a.result, a.marker);
    if (Math.abs(deviationDifference) > Number.EPSILON) return deviationDifference;
    return String(a.marker?.name || "").localeCompare(String(b.marker?.name || ""), undefined, { sensitivity: "base" });
  });
}
