// Explicit numeric endpoints avoid Recharts interpreting null as a baseline.
export function referenceChartDomain(points) {
  const numbers = points.flatMap(p => [p.value, p.refLow, p.refHigh])
    .filter(v => typeof v === "number" && Number.isFinite(v));
  if (!numbers.length) return [0, 1];
  const min = Math.min(...numbers);
  const max = Math.max(...numbers);
  const padding = Math.max(max - min, Math.abs(max), 1) * 0.1;
  const hasMaximumOnly = points.some(p => p.refLow == null && p.refHigh != null);
  return [hasMaximumOnly && min >= 0 ? 0 : min >= 0 ? Math.max(0, min - padding) : min - padding, max + padding];
}

export function referenceChartBand(lower, upper, domain) {
  if (lower == null && upper == null) return null;
  if (lower != null && upper != null && lower > upper) return null;
  return [lower ?? domain[0], upper ?? domain[1]];
}