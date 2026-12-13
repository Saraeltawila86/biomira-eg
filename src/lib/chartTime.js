import { dateFromISO } from "@/lib/retest";
import { resultSortMinutes } from "@/lib/resultTime";

export const LONG_GAP_CONFIG = { multiplier: 3, maximumDays: 183 };
export const RANGE_DAYS = { "3M": 92, "6M": 183, "1Y": 365 };

export function chartTimestamp(value) {
  const date = dateFromISO(String(value || "").slice(0, 10));
  return date ? date.getTime() : null;
}

export function chartResultTimestamp(result) {
  const date = dateFromISO(String(result?.test_date || "").slice(0, 10));
  if (!date) return null;
  const minutes = Math.max(0, resultSortMinutes(result));
  date.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return date.getTime();
}

/** Keep same-slot points visible with a five-minute display-only offset. */
export function offsetDuplicateTimestamps(points) {
  const seen = new Map();
  return points.map((point) => {
    const count = seen.get(point.timestamp) || 0;
    seen.set(point.timestamp, count + 1);
    return count ? { ...point, timestamp: point.timestamp + count * 5 * 60000 } : point;
  });
}

export function filterChartRange(points, range = "All") {
  if (range === "All" || !points.length || !RANGE_DAYS[range]) return points;
  const last = points[points.length - 1].timestamp;
  const threshold = last - RANGE_DAYS[range] * 86400000;
  return points.filter((point) => point.timestamp >= threshold);
}

export function chartTimeDomain(points) {
  if (!points.length) return [0, 1];
  if (points.length === 1) {
    const value = points[0].timestamp;
    return [value - 86400000, value + 86400000];
  }
  const first = points[0].timestamp;
  const last = points[points.length - 1].timestamp;
  const span = last - first;
  const margin = span < 86400000 ? Math.max(3600000, span * 0.08) : Math.max(86400000, span * 0.03);
  return [first - margin, last + margin];
}

export function medianDateGap(points) {
  const gaps = points.slice(1).map((point, index) => point.timestamp - points[index].timestamp).filter((gap) => gap > 0).sort((a, b) => a - b);
  if (!gaps.length) return 0;
  const middle = Math.floor(gaps.length / 2);
  return gaps.length % 2 ? gaps[middle] : (gaps[middle - 1] + gaps[middle]) / 2;
}

export function withTimeSegments(points, config = LONG_GAP_CONFIG) {
  if (points.length < 2) return points;
  const median = medianDateGap(points);
  const segments = points.map(() => ({}));
  for (let index = 0; index < points.length - 1; index++) {
    const gap = points[index + 1].timestamp - points[index].timestamp;
    const longGap = gap > config.maximumDays * 86400000 || (median > 0 && gap > config.multiplier * median);
    const key = `segment${index}`;
    segments[index] = { ...segments[index], [key]: points[index].value };
    segments[index + 1] = { ...segments[index + 1], [key]: points[index + 1].value, [`${key}Dashed`]: longGap };
  }
  return points.map((point, index) => ({ ...point, ...segments[index] }));
}

export function timeSegmentStyles(points, config = LONG_GAP_CONFIG) {
  const median = medianDateGap(points);
  return points.slice(0, -1).map((point, index) => {
    const gap = points[index + 1].timestamp - point.timestamp;
    return {
      key: `segment${index}`,
      dashed: gap > config.maximumDays * 86400000 || (median > 0 && gap > config.multiplier * median),
    };
  });
}
