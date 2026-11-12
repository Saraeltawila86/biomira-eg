// Deterministic analysis of the user's saved results. Every number, finding and
// trend shown on the AI Insights screen comes from here (and is passed to the
// AI as data) — the AI never decides counts or classifications.

import { resolveLimits, statusForResult } from "./referenceRange";
import { catalogueMarkers, linkResults } from "./catalogue";

const STATUS_RANK = { NEEDS_ATTENTION: 2, SLIGHTLY_OUTSIDE: 1, OPTIMAL: 0 };

function toDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * @param allMarkers the marker rows; only catalogue markers count (the
 *                   catalogue is the single source of truth for the total)
 * @param results the signed-in user's saved results
 */
export function buildInsightsAnalysis(allMarkers = [], results = []) {
  const markers = catalogueMarkers(allMarkers);
  // Results linked to catalogue markers by id or name / alias (oldest first).
  const linked = linkResults(allMarkers, results);
  const grouped = new Map();
  for (const m of markers) {
    const list = linked.history.get(m.id);
    if (list && list.length) grouped.set(m.id, list);
  }

  const counts = { optimal: 0, slightlyOutside: 0, attention: 0 };
  const keyFindings = [];
  const trends = [];
  let uncertainCount = 0;
  let oldestDate = null;

  for (const marker of markers) {
    const list = grouped.get(marker.id);
    if (!list || !list.length) continue;

    const latest = list[list.length - 1];
    const latestStatus = statusForResult(latest, marker);
    if (latestStatus === "NEEDS_ATTENTION") counts.attention += 1;
    else if (latestStatus === "SLIGHTLY_OUTSIDE") counts.slightlyOutside += 1;
    else if (latestStatus === "OPTIMAL") counts.optimal += 1;

    for (const r of list) {
      if (r.uncertain) uncertainCount += 1;
      const date = toDate(r.test_date);
      if (date && (!oldestDate || date < oldestDate)) oldestDate = date;
    }

    // The same two limits and status the app shows everywhere else.
    const limits = resolveLimits(latest, marker);
    const lower = limits.lowerLimit;
    const upper = limits.upperLimit;
    const unit = latest.unit || marker.unit || "";
    const rangeLabel = limits.referenceLabel;

    if (latestStatus !== "OPTIMAL") {
      let distancePercent = null;
      if (upper != null && latest.value > upper) {
        distancePercent = Math.round(((latest.value - upper) / upper) * 100);
      } else if (lower != null && latest.value < lower) {
        distancePercent = Math.round(((lower - latest.value) / lower) * 100);
      }
      keyFindings.push({
        markerId: marker.id,
        marker: marker.name,
        category: marker.category,
        subcategory: marker.subcategory || null,
        value: latest.value,
        unit,
        status: latestStatus,
        lowerLimit: lower,
        upperLimit: upper,
        referenceLabel: rangeLabel,
        distancePercent,
        testDate: latest.test_date
      });
    }

    if (list.length > 1) {
      const previous = list[list.length - 2];
      const direction =
        latest.value > previous.value ? "up" : latest.value < previous.value ? "down" : "stable";
      trends.push({
        markerId: marker.id,
        marker: marker.name,
        category: marker.category,
        subcategory: marker.subcategory || null,
        unit,
        direction,
        latest: { value: latest.value, date: latest.test_date },
        previous: { value: previous.value, date: previous.test_date }
      });
    }
  }

  const testedMarkers = grouped.size;

  keyFindings.sort((a, b) => (STATUS_RANK[b.status] ?? 0) - (STATUS_RANK[a.status] ?? 0));

  return {
    totalMarkers: markers.length,
    testedMarkers,
    counts,
    keyFindings,
    trends,
    dataQuality: {
      missingMarkers: Math.max(0, markers.length - testedMarkers),
      oldestDate: oldestDate ? oldestDate.toISOString().slice(0, 10) : null,
      uncertainCount
    }
  };
}