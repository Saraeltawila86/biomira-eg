// Deterministic analysis of every saved result. The AI receives these computed
// facts and only writes prose; it never calculates values, dates or statuses.
import { resolveLimits, statusForResult } from "./referenceRange";
import { catalogueMarkers, catalogueUnits, countingResultFor, linkResults } from "./catalogue";
import { convertValue } from "./healthUtils";
import { daysBetweenISO } from "./retest";
import { compareResultsChronologically } from "./resultTime";

const STATUS_RANK = { NEEDS_ATTENTION: 2, SLIGHTLY_OUTSIDE: 1, OPTIMAL: 0 };

function toDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function deviationScore(result, marker) {
  const { lowerLimit, upperLimit } = resolveLimits(result, marker);
  const value = Number(result.value);
  if (lowerLimit != null && value < lowerLimit) return lowerLimit > 0 ? (lowerLimit - value) / lowerLimit : lowerLimit - value;
  if (upperLimit != null && value > upperLimit) return upperLimit !== 0 ? (value - upperLimit) / Math.abs(upperLimit) : value - upperLimit;
  return 0;
}

export function markerHistoryAnalysis(marker, list = []) {
  const chronological = [...list].sort(compareResultsChronologically);
  const latest = chronological[chronological.length - 1];
  if (!latest) return null;
  const displayUnit = latest.unit || marker.unit || "";
  const points = chronological.map((result) => {
    const converted = result.unit && displayUnit && result.unit !== displayUnit
      ? convertValue(Number(result.value), result.unit, displayUnit, marker.name)
      : null;
    return {
      id: result.id,
      date: result.test_date,
      testTime: result.test_time || null,
      timeOfDay: result.time_of_day || "not_specified",
      contextTag: result.context_tag || null,
      value: converted ?? Number(result.value),
      originalValue: result.value,
      originalUnit: result.unit,
      converted: converted != null,
      status: statusForResult(result, marker),
      score: deviationScore(result, marker),
    };
  }).filter((point) => Number.isFinite(point.value) && point.date);
  if (!points.length) return null;
  const first = points[0];
  const last = points[points.length - 1];
  const elapsedDays = Math.max(0, daysBetweenISO(first.date, last.date));
  const change = last.value - first.value;
  const highest = points.reduce((best, point) => point.value > best.value ? point : best, points[0]);
  const lowest = points.reduce((best, point) => point.value < best.value ? point : best, points[0]);
  const scores = points.map((point) => point.score);
  let outsideStart = points.length - 1;
  if (last.status === "OPTIMAL") outsideStart = points.length;
  else while (outsideStart > 0 && points[outsideStart - 1].status !== "OPTIMAL") outsideStart -= 1;
  const statusChanges = [];
  for (let index = 1; index < points.length; index++) {
    if (points[index].status !== points[index - 1].status) {
      statusChanges.push({ date: points[index].date, from: points[index - 1].status, to: points[index].status });
    }
  }
  const sameDay = new Map();
  for (const point of points) {
    if (!sameDay.has(point.date)) sameDay.set(point.date, []);
    sameDay.get(point.date).push(point);
  }
  const withinDayVariation = [...sameDay.entries()].filter(([, rows]) => rows.length > 1).map(([date, rows]) => ({
    date,
    measurements: rows.map((row) => ({ value: row.value, testTime: row.testTime, timeOfDay: row.timeOfDay, contextTag: row.contextTag })),
    observedRange: Math.max(...rows.map((row) => row.value)) - Math.min(...rows.map((row) => row.value))
  }));
  return {
    markerId: marker.id,
    marker: marker.name,
    markerAr: marker.name_ar || marker.name,
    category: marker.category,
    subcategory: marker.subcategory || null,
    groupKey: marker.group_key || null,
    unit: displayUnit,
    resultCount: points.length,
    first: { date: first.date, testTime: first.testTime, timeOfDay: first.timeOfDay, contextTag: first.contextTag, value: first.value, status: first.status },
    latest: { date: last.date, testTime: last.testTime, timeOfDay: last.timeOfDay, contextTag: last.contextTag, value: last.value, status: last.status },
    direction: change > 0 ? "rising" : change < 0 ? "falling" : "stable",
    change,
    changePercent: first.value !== 0 ? (change / Math.abs(first.value)) * 100 : null,
    elapsedDays,
    changePer30Days: elapsedDays > 0 ? (change / elapsedDays) * 30 : null,
    highest: { date: highest.date, value: highest.value },
    lowest: { date: lowest.date, value: lowest.value },
    outsideSince: outsideStart < points.length ? points[outsideStart].date : null,
    outsideObservedDays: outsideStart < points.length ? Math.max(0, daysBetweenISO(points[outsideStart].date, last.date)) : 0,
    statusChanges,
    withinDayVariation,
    latestIsBestSoFar: last.score === Math.min(...scores),
    latestIsWorstSoFar: last.score === Math.max(...scores),
    points,
  };
}

export function buildInsightsAnalysis(allMarkers = [], results = []) {
  const markers = catalogueMarkers(allMarkers);
  const linked = linkResults(allMarkers, results);
  const units = catalogueUnits(markers);
  const counts = { optimal: 0, slightlyOutside: 0, attention: 0 };
  const keyFindings = [];
  const trends = [];
  const history = [];
  let uncertainCount = 0;
  let convertedCount = 0;
  let oldestDate = null;
  let testedMarkers = 0;

  for (const unit of units) {
    const counting = countingResultFor(unit, linked.history);
    if (!counting) continue;
    testedMarkers += 1;
    const marker = counting.marker;
    const list = linked.history.get(marker.id) || [];
    const latest = counting.result;
    const supporting = unit.kind === "family"
      ? unit.members.filter((m) => m.id !== marker.id).map((m) => {
          const result = (linked.history.get(m.id) || []).slice(-1)[0];
          return result ? { marker: m.name, form: m.marker_form, value: result.value, unit: result.unit, testDate: result.test_date, testTime: result.test_time || null, timeOfDay: result.time_of_day || "not_specified", contextTag: result.context_tag || null, status: statusForResult(result, m) } : null;
        }).filter(Boolean)
      : [];
    const latestStatus = statusForResult(latest, marker);
    if (latestStatus === "NEEDS_ATTENTION") counts.attention += 1;
    else if (latestStatus === "SLIGHTLY_OUTSIDE") counts.slightlyOutside += 1;
    else if (latestStatus === "OPTIMAL") counts.optimal += 1;

    for (const m of unit.members) {
      for (const result of linked.history.get(m.id) || []) {
        if (result.uncertain) uncertainCount += 1;
        if ((result.printed_unit && result.printed_unit !== result.unit) || result.unit_note) convertedCount += 1;
        const date = toDate(result.test_date);
        if (date && (!oldestDate || date < oldestDate)) oldestDate = date;
      }
    }

    const limits = resolveLimits(latest, marker);
    const lower = limits.lowerLimit;
    const upper = limits.upperLimit;
    const unitText = latest.unit || marker.unit || "";
    if (latestStatus !== "OPTIMAL") {
      let distancePercent = null;
      if (upper != null && latest.value > upper && upper !== 0) distancePercent = Math.round(((latest.value - upper) / Math.abs(upper)) * 100);
      else if (lower != null && latest.value < lower && lower > 0) distancePercent = Math.round(((lower - latest.value) / lower) * 100);
      keyFindings.push({
        markerId: marker.id, marker: marker.name, markerAr: marker.name_ar || marker.name,
        category: marker.category, subcategory: marker.subcategory || null, groupKey: marker.group_key || null,
        familyKey: unit.kind === "family" ? unit.key : null, markerForm: marker.marker_form || null,
        role: "counting", supporting, value: latest.value, unit: unitText, status: latestStatus,
        lowerLimit: lower, upperLimit: upper, referenceLabel: limits.referenceLabel,
        distancePercent, testDate: latest.test_date, testTime: latest.test_time || null, timeOfDay: latest.time_of_day || "not_specified", contextTag: latest.context_tag || null
      });
    }

    if (list.length > 1) {
      const previous = list[list.length - 2];
      trends.push({
        markerId: marker.id, marker: marker.name, markerAr: marker.name_ar || marker.name,
        category: marker.category, subcategory: marker.subcategory || null, familyKey: unit.kind === "family" ? unit.key : null,
        markerForm: marker.marker_form || null, role: "counting", unit: unitText,
        direction: latest.value > previous.value ? "up" : latest.value < previous.value ? "down" : "stable",
        latest: { value: latest.value, date: latest.test_date, testTime: latest.test_time || null, timeOfDay: latest.time_of_day || "not_specified", contextTag: latest.context_tag || null },
        previous: { value: previous.value, date: previous.test_date, testTime: previous.test_time || null, timeOfDay: previous.time_of_day || "not_specified", contextTag: previous.context_tag || null }
      });
    }
    const summary = markerHistoryAnalysis(marker, list);
    if (summary) history.push(summary);
  }

  const relatedPatterns = [];
  for (let a = 0; a < history.length; a++) {
    for (let b = a + 1; b < history.length; b++) {
      const left = history[a];
      const right = history[b];
      if (left.direction === "stable" || left.direction !== right.direction) continue;
      const start = left.first.date > right.first.date ? left.first.date : right.first.date;
      const end = left.latest.date < right.latest.date ? left.latest.date : right.latest.date;
      if (start <= end) relatedPatterns.push({ markerA: left.marker, markerB: right.marker, direction: left.direction, observedFrom: start, observedTo: end });
    }
  }

  keyFindings.sort((a, b) => (STATUS_RANK[b.status] ?? 0) - (STATUS_RANK[a.status] ?? 0));
  return {
    totalMarkers: units.length,
    testedMarkers,
    counts,
    keyFindings,
    trends,
    history,
    relatedPatterns: relatedPatterns.slice(0, 12),
    dataQuality: {
      missingMarkers: Math.max(0, units.length - testedMarkers),
      oldestDate: oldestDate ? oldestDate.toISOString().slice(0, 10) : null,
      uncertainCount,
      convertedCount,
    }
  };
}
