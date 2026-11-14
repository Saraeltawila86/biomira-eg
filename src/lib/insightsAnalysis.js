// Deterministic analysis of the user's saved results. Every number, finding and
// trend shown on the AI Insights screen comes from here (and is passed to the
// AI as data) — the AI never decides counts or classifications.

import { resolveLimits, statusForResult } from "./referenceRange";
import { catalogueMarkers, catalogueUnits, countingResultFor, linkResults } from "./catalogue";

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
  // One entry per marker as it is counted: a cell type with an absolute count and
  // a percentage is ONE marker, counted by its newest result (absolute wins a tie).
  const units = catalogueUnits(markers);

  const counts = { optimal: 0, slightlyOutside: 0, attention: 0 };
  const keyFindings = [];
  const trends = [];
  let uncertainCount = 0;
  let oldestDate = null;
  let testedMarkers = 0;

  for (const unit of units) {
    const counting = countingResultFor(unit, linked.history);
    if (!counting) continue;
    testedMarkers += 1;
    const marker = counting.marker;
    const list = linked.history.get(marker.id) || [];
    const latest = counting.result;
    // The other form of the same cell type: passed to the model as supporting
    // data, never counted a second time.
    const supporting = unit.kind === "family"
      ? unit.members
          .filter(m => m.id !== marker.id)
          .map(m => {
            const r = (linked.history.get(m.id) || []).slice(-1)[0];
            return r ? { marker: m.name, form: m.marker_form, value: r.value, unit: r.unit, status: statusForResult(r, m) } : null;
          })
          .filter(Boolean)
      : [];

    const latestStatus = statusForResult(latest, marker);
    if (latestStatus === "NEEDS_ATTENTION") counts.attention += 1;
    else if (latestStatus === "SLIGHTLY_OUTSIDE") counts.slightlyOutside += 1;
    else if (latestStatus === "OPTIMAL") counts.optimal += 1;

    for (const m of unit.members) {
      for (const r of linked.history.get(m.id) || []) {
        if (r.uncertain) uncertainCount += 1;
        const date = toDate(r.test_date);
        if (date && (!oldestDate || date < oldestDate)) oldestDate = date;
      }
    }

    // The same two limits and status the app shows everywhere else.
    const limits = resolveLimits(latest, marker);
    const lower = limits.lowerLimit;
    const upper = limits.upperLimit;
    const unitText = latest.unit || marker.unit || "";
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
        groupKey: marker.group_key || null,
        familyKey: unit.kind === "family" ? unit.key : null,
        markerForm: marker.marker_form || null,
        role: "counting",
        supporting,
        value: latest.value,
        unit: unitText,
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
        familyKey: unit.kind === "family" ? unit.key : null,
        markerForm: marker.marker_form || null,
        role: "counting",
        unit: unitText,
        direction,
        latest: { value: latest.value, date: latest.test_date },
        previous: { value: previous.value, date: previous.test_date }
      });
    }
  }

  keyFindings.sort((a, b) => (STATUS_RANK[b.status] ?? 0) - (STATUS_RANK[a.status] ?? 0));

  return {
    totalMarkers: units.length,
    testedMarkers,
    counts,
    keyFindings,
    trends,
    dataQuality: {
      missingMarkers: Math.max(0, units.length - testedMarkers),
      oldestDate: oldestDate ? oldestDate.toISOString().slice(0, 10) : null,
      uncertainCount
    }
  };
}