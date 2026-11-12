// Single source of truth for reference limits and result status.
//
// Every screen (review, charts, result cards, dashboard counts, reports and AI
// insights) reads its status from here, so they can never disagree.
//
// A result carries at most ONE lower limit and ONE upper limit. Categorized
// reports keep only their favourable band, whose bounds become those limits.

// Tolerance used beyond a limit, as a percentage of the limit itself.
// Change this single value to make the "Slightly outside" band wider or tighter.
export const TOLERANCE_PERCENT = 25;

export const REFERENCE_TYPES = {
  MIN: "min",
  MAX: "max",
  RANGE: "range",
  CATEGORIZED: "categorized"
};

const RANK = { OPTIMAL: 0, SLIGHTLY_OUTSIDE: 1, NEEDS_ATTENTION: 2 };

const toNum = (v) => {
  if (v === "" || v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

// A lower limit of 0 means "no lower limit": nothing can be below zero, so a
// printed or stored 0 never narrows the band.
const lowerBound = (v) => {
  const n = toNum(v);
  return n != null && n > 0 ? n : null;
};

export function referenceTypeFor(lowerLimit, upperLimit) {
  const low = toNum(lowerLimit);
  const high = toNum(upperLimit);
  if (low != null && high != null) return REFERENCE_TYPES.RANGE;
  if (high != null) return REFERENCE_TYPES.MAX;
  if (low != null) return REFERENCE_TYPES.MIN;
  return "";
}

// 25% of the limit itself (never of the range width). A zero or negative limit
// cannot produce a percentage, so the caller falls back to the other side.
function toleranceOf(limit) {
  return limit != null && limit > 0 ? (limit * TOLERANCE_PERCENT) / 100 : null;
}

/**
 * Status from the two limits alone.
 * value on a limit counts as inside; exactly 75% / 125% of a limit counts as
 * "Slightly outside".
 */
export function calculateStatusFromLimits(value, lowerLimit, upperLimit) {
  const v = toNum(value);
  if (v == null) return "NEEDS_ATTENTION";

  const low = lowerBound(lowerLimit);
  const high = toNum(upperLimit);
  if (low == null && high == null) return "NEEDS_ATTENTION";

  const verdicts = [];

  if (low != null && v < low) {
    const tolerance = toleranceOf(low) ?? toleranceOf(high);
    if (tolerance == null) verdicts.push("NEEDS_ATTENTION");
    else verdicts.push(low - v <= tolerance ? "SLIGHTLY_OUTSIDE" : "NEEDS_ATTENTION");
  }

  if (high != null && v > high) {
    const tolerance = toleranceOf(high) ?? toleranceOf(low);
    if (tolerance == null) verdicts.push("NEEDS_ATTENTION");
    else verdicts.push(v - high <= tolerance ? "SLIGHTLY_OUTSIDE" : "NEEDS_ATTENTION");
  }

  if (!verdicts.length) return "OPTIMAL";
  return verdicts.reduce((worst, s) => (RANK[s] > RANK[worst] ? s : worst), "OPTIMAL");
}

// Legacy tier lists (older saved results) reduced to plain bands.
function legacyTiers(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map((tier) => ({
      label: typeof tier?.label === "string" ? tier.label.trim() : "",
      min: toNum(tier?.min),
      max: toNum(tier?.max),
      is_normal: !!tier?.is_normal
    }))
    .filter((tier) => tier.min != null || tier.max != null || tier.label);
}

/**
 * The two limits of a result, whatever era it was saved in:
 * new limit fields -> legacy normal tier -> legacy flat range -> marker default.
 * @returns {{lowerLimit:number|null, upperLimit:number|null, referenceType:string,
 *            referenceLabel:string, categoryUsed:string, fullReferenceText:string,
 *            rangeSource:string, fromLegacy:boolean}}
 */
export function resolveLimits(source, marker = null) {
  const result = source || {};
  const storedLow = lowerBound(result.lower_limit);
  const storedHigh = toNum(result.upper_limit);

  if (storedLow != null || storedHigh != null) {
    return {
      lowerLimit: storedLow,
      upperLimit: storedHigh,
      referenceType: result.reference_type || referenceTypeFor(storedLow, storedHigh),
      referenceLabel: result.reference_label || result.reference_range || "",
      categoryUsed: result.category_used || "",
      fullReferenceText: result.full_reference_text || result.reference_range || "",
      rangeSource: result.range_source || "report",
      fromLegacy: false
    };
  }

  // Older results: take the band that was marked as the normal/healthy one.
  const normal = legacyTiers(result.reference_tiers).find((tier) => tier.is_normal);
  if (normal) {
    return {
      lowerLimit: lowerBound(normal.min),
      upperLimit: normal.max,
      referenceType: result.reference_tiers?.length > 1 ? REFERENCE_TYPES.CATEGORIZED : referenceTypeFor(normal.min, normal.max),
      referenceLabel: result.reference_range || normal.label || "",
      categoryUsed: normal.label || "",
      fullReferenceText: result.reference_range || normal.label || "",
      rangeSource: "report",
      fromLegacy: true
    };
  }

  // Older results: a flat printed range.
  const flatLow = lowerBound(result.reference_lower);
  const flatHigh = toNum(result.reference_upper);
  if (flatLow != null || flatHigh != null) {
    return {
      lowerLimit: flatLow,
      upperLimit: flatHigh,
      referenceType: referenceTypeFor(flatLow, flatHigh),
      referenceLabel: result.reference_range || "",
      categoryUsed: "",
      fullReferenceText: result.reference_range || "",
      rangeSource: result.range_source || "report",
      fromLegacy: true
    };
  }

  // Nothing on the result: fall back to the app's standard range for the marker.
  return {
    lowerLimit: lowerBound(marker?.optimal_lower),
    upperLimit: toNum(marker?.optimal_upper),
    referenceType: referenceTypeFor(marker?.optimal_lower, marker?.optimal_upper),
    referenceLabel: "",
    categoryUsed: "",
    fullReferenceText: "",
    rangeSource: "standard",
    fromLegacy: false
  };
}

/** Status of a saved result, always recomputed from its limits. */
export function statusForResult(result, marker = null) {
  if (!result) return "NOT_TESTED";
  const { lowerLimit, upperLimit } = resolveLimits(result, marker);
  if (lowerLimit == null && upperLimit == null) return result.status || "NEEDS_ATTENTION";
  return calculateStatusFromLimits(result.value, lowerLimit, upperLimit);
}

/** "30 – 100", "≤ 200", "≥ 60" or "" when there is no limit at all. */
export function formatLimits(lowerLimit, upperLimit) {
  const low = toNum(lowerLimit);
  const high = toNum(upperLimit);
  if (low != null && high != null) return `${low} – ${high}`;
  if (high != null) return `≤ ${high}`;
  if (low != null) return `≥ ${low}`;
  return "";
}

/** What to show as the reference for a result (printed label, else the limits). */
export function referenceDisplay(result, marker = null) {
  const limits = resolveLimits(result, marker);
  return limits.referenceLabel || formatLimits(limits.lowerLimit, limits.upperLimit);
}

/**
 * Normalises a stored/extracted result into the two-limit format (used when
 * saving and when migrating older records).
 */
export function toLimitFields(result, marker = null) {
  const limits = resolveLimits(result, marker);
  const label =
    limits.referenceLabel ||
    limits.fullReferenceText ||
    formatLimits(limits.lowerLimit, limits.upperLimit);
  return {
    lower_limit: limits.lowerLimit,
    upper_limit: limits.upperLimit,
    reference_type: limits.referenceType || referenceTypeFor(limits.lowerLimit, limits.upperLimit),
    reference_label: label,
    reference_range: label,
    category_used: limits.categoryUsed || "",
    full_reference_text: limits.fullReferenceText || limits.referenceLabel || "",
    range_source: ["standard", "manual"].includes(limits.rangeSource) ? limits.rangeSource : "report",
    status: calculateStatusFromLimits(result?.value, limits.lowerLimit, limits.upperLimit)
  };
}

/** True when a result still needs at least one limit before it can be saved. */
export function hasLimit(result) {
  return lowerBound(result?.lower_limit) != null || toNum(result?.upper_limit) != null;
}