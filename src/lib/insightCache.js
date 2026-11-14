import { formatDistanceToNow } from "date-fns";
import { ar, enUS } from "date-fns/locale";
import { api } from "@/api/client";
import { buildInsightsAnalysis } from "./insightsAnalysis";
import { resolveLimits, statusForResult, formatLimits } from "./referenceRange";
import { ageFromDob } from "./profile";
import { catalogueMarkers, catalogueUnits, groupLabel, groupPathLabel, unitLabel } from "./catalogue";

const LOCALES = { en: enUS, ar };

// Bumped whenever the stored insight structure changes, so older records are
// never rendered as if they were current.
export const INSIGHTS_PAYLOAD_VERSION = 2;

// djb2 — deterministic, fast, good enough for change detection
function hashString(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
  }
  return h.toString(36);
}

export function computeMarkerFingerprint(marker, results, lang = "en") {
  const sorted = [...results].sort(
    (a, b) => (a.test_date || "").localeCompare(b.test_date || "") || (a.id || "").localeCompare(b.id || "")
  );
  return hashString(JSON.stringify({
    l: lang,
    m: `${marker.optimal_lower}|${marker.optimal_upper}|${marker.unit}|${marker.category}|${marker.subcategory || ""}`,
    r: sorted.map(r => `${r.id}|${r.value}|${r.test_date}|${r.status}|${r.unit}`)
  }));
}

export function computeCollectiveFingerprint(allMarkers, results, lang = "en", profile = null) {
  // The catalogue (its size, groups and standard ranges) is part of the input,
  // so a catalogue change shows the "data has changed" banner.
  const sm = catalogueMarkers(allMarkers).sort((a, b) => (a.id || "").localeCompare(b.id || ""));
  const sr = [...results].sort(
    (a, b) => (a.test_date || "").localeCompare(b.test_date || "") || (a.id || "").localeCompare(b.id || "")
  );
  return hashString(JSON.stringify({
    l: lang,
    p: profile ? `${profile.date_of_birth || ""}|${profile.gender || ""}` : "",
    n: sm.length,
    m: sm.map(m => `${m.id}|${m.category}|${m.subcategory || ""}|${m.male_lower}|${m.male_upper}|${m.female_lower}|${m.female_upper}|${m.unit}`),
    r: sr.map(r => `${r.id}|${r.value}|${r.test_date}|${r.status}|${r.unit}|${r.marker_name}`)
  }));
}

async function getCached(scope, markerId) {
  const query = markerId ? { scope, marker_id: markerId } : { scope };
  const res = await api.entities.Insight.filter(query, { sort: "-updated_date", limit: 1 });
  return res.items?.[0] || null;
}

async function saveInsight(existing, scope, markerId, fingerprint, payload, extra = {}) {
  const data = {
    scope,
    marker_id: markerId ?? null,
    input_fingerprint: fingerprint,
    payload,
    ...extra
  };
  if (existing?.id) return api.entities.Insight.update(existing.id, data);
  return api.entities.Insight.create(data);
}

/** Marker-level insights (opened from a marker's own page). */
export async function loadOrGenerateMarkerInsights(marker, results, { force = false, lang = "en" } = {}) {
  const fingerprint = computeMarkerFingerprint(marker, results, lang);
  if (!force) {
    const cached = await getCached("marker", marker.id);
    if (cached && cached.input_fingerprint === fingerprint) {
      return { insights: cached.payload?.insights || null, record: cached, fromCache: true };
    }
  }
  // The reference limits saved with the newest result are the ones the app shows.
  const newest = [...results].sort((a, b) => String(a.test_date || "").localeCompare(String(b.test_date || ""))).pop();
  const newestLimits = resolveLimits(newest, marker);
  const res = await api.functions.invoke("generateHealthInsights", {
    markerName: marker.name,
    markerGroup: groupLabel(marker.category, marker.subcategory, "en"),
    markerUnit: marker.unit,
    optimalLower: newestLimits.lowerLimit,
    optimalUpper: newestLimits.upperLimit,
    referenceLabel: newestLimits.referenceLabel || formatLimits(newestLimits.lowerLimit, newestLimits.upperLimit),
    language: lang,
    results: results.map(r => {
      const limits = resolveLimits(r, marker);
      return {
        test_date: r.test_date,
        value: r.value,
        unit: r.unit,
        status: statusForResult(r, marker),
        lowerLimit: limits.lowerLimit,
        upperLimit: limits.upperLimit,
        referenceLabel: limits.referenceLabel
      };
    })
  });
  const payload = res.data;
  const existing = await getCached("marker", marker.id);
  const record = await saveInsight(existing, "marker", marker.id, fingerprint, payload, {
    generated_at: new Date().toISOString(),
    language: lang
  });
  return { insights: payload?.insights || null, record, fromCache: false };
}

/** The stored collective insight record for the signed-in user (or null). */
export async function getCollectiveInsight() {
  return getCached("collective", null);
}

/**
 * Generates new collective insights. Only ever called from an explicit user
 * action — opening the AI Insights screen never reaches the AI.
 */
export async function generateCollectiveInsights({ markers, results, lang = "en", profile = null }) {
  const analysis = buildInsightsAnalysis(markers, results);
  const stats = {
    total: analysis.totalMarkers,
    tested: analysis.testedMarkers,
    optimal: analysis.counts.optimal,
    slightlyOutside: analysis.counts.slightlyOutside,
    attention: analysis.counts.attention
  };
  const fingerprint = computeCollectiveFingerprint(markers, results, lang, profile);

  const res = await api.functions.invoke("generateCollectiveInsights", {
    language: lang,
    patient: {
      age: profile?.date_of_birth ? ageFromDob(profile.date_of_birth) : null,
      gender: profile?.gender || null
    },
    stats,
    keyFindings: analysis.keyFindings,
    trends: analysis.trends,
    dataQuality: analysis.dataQuality,
    // Families are sent as one marker carrying both forms, so the model can never
    // count the absolute count and the percentage as two markers.
    markers: catalogueUnits(catalogueMarkers(markers)).map(u => ({
      name: unitLabel(u, "en"),
      category: u.marker.category,
      subcategory: u.marker.subcategory || null,
      group: groupPathLabel(u.marker.category, u.marker.subcategory, u.marker.group_key, "en"),
      unit: u.marker.unit,
      family: u.kind === "family" ? u.key : null,
      forms: u.kind === "family"
        ? { absolute: u.absolute?.name || null, percent: u.percent?.name || null }
        : null
    }))
  });

  const narrative = res?.data;
  if (!narrative || narrative.error) {
    throw new Error(narrative?.error || "Insight generation failed");
  }

  // Written in code, never by the AI.
  const generatedAt = new Date().toISOString();

  const payload = {
    version: INSIGHTS_PAYLOAD_VERSION,
    generatedAt,
    lang,
    stats,
    keyFindings: analysis.keyFindings,
    trends: analysis.trends,
    dataQuality: analysis.dataQuality,
    narrative
  };

  const existing = await getCached("collective", null);
  const record = await saveInsight(existing, "collective", null, fingerprint, payload, {
    generated_at: generatedAt,
    language: lang
  });
  return { payload, record };
}

/**
 * Drops every stored insight for the signed-in user. Used when they no longer
 * have any results, and after a result is deleted, so stale AI output can never
 * be shown.
 */
export async function clearCachedInsights() {
  const me = await api.auth.me();
  await api.entities.Insight.deleteMany({ created_by_id: me.id });
}

export function formatGeneratedAgo(date, lang = "en") {
  try {
    return formatDistanceToNow(new Date(date), { addSuffix: true, locale: LOCALES[lang] || enUS });
  } catch {
    return "";
  }
}