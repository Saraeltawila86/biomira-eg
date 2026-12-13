import { formatDistanceToNow } from "date-fns";
import { ar, enUS } from "date-fns/locale";
import { api } from "@/api/client";
import { buildInsightsAnalysis, markerHistoryAnalysis } from "./insightsAnalysis";
import { resolveLimits, statusForResult, formatLimits } from "./referenceRange";
import { ageFromDob } from "./profile";
import { catalogueMarkers, catalogueUnits, groupLabel, groupPathLabel, unitLabel } from "./catalogue";
import { loadRetestRules } from "./retestClient";
import { dateOf, daysBetweenISO, suggestRetestWindow, todayISO } from "./retest";
import { loadAllSavedResults } from "./resultHistory";
import { compareResultsChronologically } from "./resultTime";
import { englishInsightMarkerNames } from "./insightMarkerNames";
export { loadAllSavedResults } from "./resultHistory";

const LOCALES = { en: enUS, ar };
export const INSIGHTS_PAYLOAD_VERSION = 3;

function hashString(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = (((h << 5) + h + str.charCodeAt(i)) >>> 0);
  return h.toString(36);
}

const resultFingerprint = (r) => `${r.id}|${r.value}|${r.test_date}|${r.test_time || ""}|${r.time_of_day || "not_specified"}|${r.context_tag || ""}|${r.status}|${r.unit}|${r.marker_name}|${r.lower_limit}|${r.upper_limit}|${r.reference_label}|${r.uncertain}|${r.printed_unit}`;

export function computeMarkerFingerprint(marker, results, lang = "en") {
  const sorted = [...results].sort(compareResultsChronologically);
  return hashString(JSON.stringify({
    l: lang,
    m: `${marker.optimal_lower}|${marker.optimal_upper}|${marker.unit}|${marker.category}|${marker.subcategory || ""}|${marker.name_ar || ""}`,
    r: sorted.map(resultFingerprint)
  }));
}

export function computeCollectiveFingerprint(allMarkers, results, lang = "en", profile = null) {
  const sm = catalogueMarkers(allMarkers).sort((a, b) => (a.id || "").localeCompare(b.id || ""));
  const sr = [...results].sort(compareResultsChronologically);
  return hashString(JSON.stringify({
    l: lang,
    p: profile ? `${profile.date_of_birth || ""}|${profile.gender || ""}` : "",
    n: sm.length,
    m: sm.map(m => `${m.id}|${m.category}|${m.subcategory || ""}|${m.male_lower}|${m.male_upper}|${m.female_lower}|${m.female_upper}|${m.unit}|${m.name_ar || ""}`),
    r: sr.map(resultFingerprint)
  }));
}

async function getCached(scope, markerId, lang = null) {
  const query = markerId ? { scope, marker_id: markerId } : { scope };
  const res = await api.entities.Insight.filter(query, { sort: "-updated_date", limit: 20 });
  const rows = res.items || [];
  if (lang) return rows.find((row) => row.language === lang || row.payload?.lang === lang) || null;
  return rows[0] || null;
}

async function saveInsight(existing, scope, markerId, fingerprint, payload, extra = {}) {
  const data = { scope, marker_id: markerId ?? null, input_fingerprint: fingerprint, payload, ...extra };
  if (existing?.id) return api.entities.Insight.update(existing.id, data);
  return api.entities.Insight.create(data);
}

/** Marker pages load saved prose only. Generation happens after a save or on Refresh. */
export async function loadOrGenerateMarkerInsights(marker, results, { force = false, lang = "en" } = {}) {
  const fingerprint = computeMarkerFingerprint(marker, results, lang);
  const displayInsights = (payload) => englishInsightMarkerNames(payload?.insights || null, [{ name: marker.name, nameAr: marker.name_ar }]);
  if (!force) {
    const cached = await getCached("marker", marker.id, lang);
    if (cached) return { insights: displayInsights(cached.payload), record: cached, fromCache: true, stale: cached.input_fingerprint !== fingerprint };
    const otherLanguage = await getCached("marker", marker.id);
    if (otherLanguage) return { insights: displayInsights(otherLanguage.payload), record: otherLanguage, fromCache: true, languageMismatch: true };
    return { insights: null, record: null, fromCache: true };
  }

  const chronological = [...results].sort(compareResultsChronologically);
  const newest = chronological[chronological.length - 1];
  const newestLimits = resolveLimits(newest, marker);
  const res = await api.functions.invoke("generateHealthInsights", {
    markerName: marker.name,
    markerNameAr: marker.name_ar || marker.name,
    markerGroup: groupLabel(marker.category, marker.subcategory, lang),
    markerUnit: marker.unit,
    optimalLower: newestLimits.lowerLimit,
    optimalUpper: newestLimits.upperLimit,
    referenceLabel: newestLimits.referenceLabel || formatLimits(newestLimits.lowerLimit, newestLimits.upperLimit),
    language: lang,
    history: markerHistoryAnalysis(marker, chronological),
    results: chronological.map(r => {
      const limits = resolveLimits(r, marker);
      return { test_date: r.test_date, test_time: r.test_time || null, time_of_day: r.time_of_day || "not_specified", context_tag: r.context_tag || null, value: r.value, unit: r.unit, status: statusForResult(r, marker), lowerLimit: limits.lowerLimit, upperLimit: limits.upperLimit, referenceLabel: limits.referenceLabel };
    })
  });
  const payload = res.data;
  if (!payload || !Array.isArray(payload.insights) || !payload.insights.length || payload.error) {
    throw new Error("Insight generation failed. Please retry.");
  }
  const existing = await getCached("marker", marker.id, lang);
  const record = await saveInsight(existing, "marker", marker.id, fingerprint, payload, { generated_at: new Date().toISOString(), language: lang });
  return { insights: displayInsights(payload), record, fromCache: false };
}

export async function getCollectiveInsight(lang = null) {
  return (await getCached("collective", null, lang)) || getCached("collective", null);
}

export async function generateCollectiveInsights({ markers, results, lang = "en", profile = null }) {
  const analysis = buildInsightsAnalysis(markers, results);
  const stats = { total: analysis.totalMarkers, tested: analysis.testedMarkers, optimal: analysis.counts.optimal, slightlyOutside: analysis.counts.slightlyOutside, attention: analysis.counts.attention };
  const fingerprint = computeCollectiveFingerprint(markers, results, lang, profile);
  const rules = await loadRetestRules();
  const today = todayISO();
  const monitoring = analysis.keyFindings.map((finding) => {
    const marker = markers.find((item) => item.id === finding.markerId);
    const suggestion = suggestRetestWindow({ marker, status: finding.status, latestDate: dateOf(finding.testDate), config: rules.config, settings: rules.settings, today });
    return { markerId: finding.markerId, marker: finding.marker, markerAr: finding.markerAr, status: finding.status, weeks: suggestion.weeks, start: suggestion.start, end: suggestion.end, windowDays: suggestion.windowDays };
  });
  const dataQuality = {
    ...analysis.dataQuality,
    oldResults: analysis.history.filter((entry) => daysBetweenISO(entry.latest.date, today) > 365).length,
  };
  const res = await api.functions.invoke("generateCollectiveInsights", {
    language: lang,
    patient: { age: profile?.date_of_birth ? ageFromDob(profile.date_of_birth) : null, gender: profile?.gender || null },
    stats,
    keyFindings: analysis.keyFindings,
    trends: analysis.trends,
    history: analysis.history,
    relatedPatterns: analysis.relatedPatterns,
    monitoring,
    dataQuality,
    markers: catalogueUnits(catalogueMarkers(markers)).map(u => ({
      id: u.marker.id,
      name: unitLabel(u, "en"),
      nameAr: unitLabel(u, "ar"),
      category: u.marker.category,
      subcategory: u.marker.subcategory || null,
      group: groupPathLabel(u.marker.category, u.marker.subcategory, u.marker.group_key, lang),
      unit: u.marker.unit,
      family: u.kind === "family" ? u.key : null,
      forms: u.kind === "family" ? { absolute: u.absolute?.name || null, percent: u.percent?.name || null } : null
    }))
  });
  const narrative = res?.data;
  if (!narrative || narrative.error) throw new Error(narrative?.error || "Insight generation failed");
  const generatedAt = new Date().toISOString();
  const payload = { version: INSIGHTS_PAYLOAD_VERSION, generatedAt, lang, stats, keyFindings: analysis.keyFindings, trends: analysis.trends, history: analysis.history, dataQuality, monitoring, narrative };
  const existing = await getCached("collective", null, lang);
  const record = await saveInsight(existing, "collective", null, fingerprint, payload, { generated_at: generatedAt, language: lang });
  return { payload, record };
}

export async function clearCachedInsights() {
  const me = await api.auth.me();
  await api.entities.Insight.deleteMany({ created_by_id: me.id });
}

export function formatGeneratedAgo(date, lang = "en") {
  try { return formatDistanceToNow(new Date(date), { addSuffix: true, locale: LOCALES[lang] || enUS }); } catch { return ""; }
}
