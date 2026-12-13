// The biomarker catalogue: one place for categories, sub-categories, marker
// matching, standard reference ranges and the "x of total" counts.
//
// The markers themselves live in the `markers` table (one row per catalogue
// marker, with aliases and male/female standard limits). This module holds the
// category structure (order, names in English and Arabic, colour and icon per
// group) and the helpers every screen and the server use, so nothing else in
// the app hardcodes marker names, categories or the total count.
//
// Pure JavaScript (no React), shared by the browser and the server.

import { statusForResult } from "./referenceRange";
import { compareResultsChronologically, resultSortMinutes } from "./resultTime";

export const OTHER_CATEGORY = "Other";

/** Category > sub-category tree, in display order. Keys match the database values. */
export const CATEGORY_TREE = [
  {
    key: "Core",
    en: "Core",
    ar: "الأساسية",
    tone: "sky",
    icon: "HeartPulse",
    subcategories: [
      {
        key: "Blood Count (CBC)",
        en: "Blood Count (CBC)",
        ar: "صورة الدم الكاملة",
        icon: "Droplet",
        // Optional third level inside this sub-category, in display order.
        groups: [
          { key: "White Cell Differential", en: "White Cell Differential", ar: "التفريق الكروي الأبيض", icon: "Microscope" },
        ],
      },
      { key: "Metabolic (Glucose)", en: "Metabolic (Glucose)", ar: "الأيض (السكر)", icon: "Zap" },
      { key: "Kidney", en: "Kidney", ar: "وظائف الكلى", icon: "FlaskConical" },
      { key: "Electrolytes and Minerals", en: "Electrolytes and Minerals", ar: "الأملاح والمعادن", icon: "Atom" },
      { key: "Liver", en: "Liver", ar: "وظائف الكبد", icon: "Beaker" },
      { key: "Thyroid", en: "Thyroid", ar: "الغدة الدرقية", icon: "Activity" },
      { key: "Inflammation", en: "Inflammation", ar: "الالتهاب", icon: "Flame" },
      { key: "Hormones", en: "Hormones", ar: "الهرمونات", icon: "Dna" },
      { key: "Other", en: "Other", ar: "أخرى", icon: "TestTube" },
    ],
  },
  {
    key: "Lipids",
    en: "Lipids",
    ar: "الدهون",
    tone: "rose",
    icon: "Heart",
    subcategories: [],
  },
  {
    key: "Nutrients",
    en: "Nutrients",
    ar: "المغذيات",
    tone: "amber",
    icon: "Leaf",
    subcategories: [
      { key: "Vitamins", en: "Vitamins", ar: "الفيتامينات", icon: "Sun" },
      { key: "Iron Profile", en: "Iron Profile", ar: "صورة الحديد", icon: "Droplet" },
      { key: "Trace Elements", en: "Trace Elements", ar: "العناصر النادرة", icon: "Gem" },
    ],
  },
  {
    key: OTHER_CATEGORY,
    en: "Other / Uncategorized",
    ar: "أخرى / غير مصنفة",
    tone: "slate",
    icon: "TestTube",
    subcategories: [],
  },
];

/** The catalogue categories that count towards totals (everything except Other). */
export const CATALOGUE_CATEGORY_KEYS = CATEGORY_TREE.filter((c) => c.key !== OTHER_CATEGORY).map((c) => c.key);

const CATEGORY_BY_KEY = new Map(CATEGORY_TREE.map((c, i) => [c.key, { ...c, order: i }]));

export function categoryInfo(key) {
  return CATEGORY_BY_KEY.get(key) || CATEGORY_BY_KEY.get(OTHER_CATEGORY);
}

export function subcategoryInfo(categoryKey, subKey) {
  if (!subKey) return null;
  const cat = CATEGORY_BY_KEY.get(categoryKey);
  const found = cat?.subcategories.find((s) => s.key === subKey);
  return found || { key: subKey, en: subKey, ar: subKey, icon: cat?.icon || "TestTube" };
}

/** A category key the tree knows, else Other. */
export function cleanCategory(key) {
  return CATEGORY_BY_KEY.has(key) ? key : OTHER_CATEGORY;
}

/** A sub-category key valid for that category, else null. */
export function cleanSubcategory(categoryKey, subKey) {
  const cat = CATEGORY_BY_KEY.get(categoryKey);
  if (!cat || !subKey) return null;
  return cat.subcategories.some((s) => s.key === subKey) ? subKey : null;
}

export function categoryLabel(key, lang = "en") {
  const c = categoryInfo(key);
  return lang === "ar" ? c.ar : c.en;
}

export function subcategoryLabel(categoryKey, subKey, lang = "en") {
  const s = subcategoryInfo(categoryKey, subKey);
  if (!s) return "";
  return lang === "ar" ? s.ar : s.en;
}

/** The third-level group inside a sub-category ("White Cell Differential"). */
export function subgroupInfo(categoryKey, subKey, groupKey) {
  if (!groupKey) return null;
  const s = subcategoryInfo(categoryKey, subKey);
  const found = (s?.groups || []).find((g) => g.key === groupKey);
  return found || { key: groupKey, en: groupKey, ar: groupKey, icon: s?.icon || "TestTube" };
}

export function subgroupLabel(categoryKey, subKey, groupKey, lang = "en") {
  const g = subgroupInfo(categoryKey, subKey, groupKey);
  if (!g) return "";
  return lang === "ar" ? g.ar : g.en;
}

/** "Core › Kidney" (or just "Lipids"). */
export function groupLabel(categoryKey, subKey, lang = "en") {
  const sep = " › ";
  const sub = subcategoryLabel(categoryKey, subKey, lang);
  return sub ? `${categoryLabel(categoryKey, lang)}${sep}${sub}` : categoryLabel(categoryKey, lang);
}

/** "Core › Blood Count (CBC) › White Cell Differential" when a group exists. */
export function groupPathLabel(categoryKey, subKey, groupKey, lang = "en") {
  const base = groupLabel(categoryKey, subKey, lang);
  const group = subgroupLabel(categoryKey, subKey, groupKey, lang);
  return group ? `${base} › ${group}` : base;
}

/** Markers that are part of the catalogue (they count towards totals). */
export function isCatalogueMarker(marker) {
  return Boolean(marker?.catalogue_key) && marker?.category !== OTHER_CATEGORY;
}

function subOrder(categoryKey, subKey) {
  const cat = CATEGORY_BY_KEY.get(categoryKey);
  if (!cat) return 999;
  if (!subKey) return -1;
  const i = cat.subcategories.findIndex((s) => s.key === subKey);
  return i === -1 ? 998 : i;
}

/** Ungrouped items come first, then the sub-category's groups in tree order. */
function subgroupOrder(categoryKey, subKey, groupKey) {
  if (!groupKey) return -1;
  const groups = subcategoryInfo(categoryKey, subKey)?.groups || [];
  const i = groups.findIndex((g) => g.key === groupKey);
  return i === -1 ? 998 : i;
}

/** Catalogue order: category, sub-category, group, then the marker's display order. */
export function compareMarkers(a, b) {
  const ca = categoryInfo(a.category).order;
  const cb = categoryInfo(b.category).order;
  if (ca !== cb) return ca - cb;
  const sa = subOrder(a.category, a.subcategory);
  const sb = subOrder(b.category, b.subcategory);
  if (sa !== sb) return sa - sb;
  const ga = subgroupOrder(a.category, a.subcategory, a.group_key);
  const gb = subgroupOrder(b.category, b.subcategory, b.group_key);
  if (ga !== gb) return ga - gb;
  const da = Number(a.display_order) || 0;
  const db = Number(b.display_order) || 0;
  if (da !== db) return da - db;
  return String(a.name || "").localeCompare(String(b.name || ""));
}

export function sortMarkers(markers) {
  return [...(markers || [])].sort(compareMarkers);
}

/** The catalogue markers only, in catalogue order. Their count is the total. */
export function catalogueMarkers(markers) {
  return sortMarkers((markers || []).filter(isCatalogueMarker));
}

// ------------------------------------------------------------------ matching

const ARABIC_FOLD = [
  [/[\u064B-\u0652\u0670\u0640]/g, ""],
  [/[إأآٱ]/g, "ا"],
  [/ى/g, "ي"],
  [/ة/g, "ه"],
  [/ؤ/g, "و"],
  [/ئ/g, "ي"],
];
const NOISE_WORDS = new Set(["serum", "s", "plasma", "blood", "level", "levels", "test", "the", "في", "الدم", "مستوى", "تحليل"]);

function fold(value) {
  let s = String(value || "").toLowerCase().normalize("NFKC");
  for (const [re, to] of ARABIC_FOLD) s = s.replace(re, to);
  return s.replace(/µ|μ/g, "u");
}

/** Exact comparison key: letters and digits only. */
export function nameKey(value) {
  return fold(value).replace(/[^\p{L}\p{N}]+/gu, "");
}

function tokens(value) {
  return fold(value)
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

/** Looser key: noise words dropped, word order ignored ("Glucose, fasting" = "Fasting glucose"). */
export function looseKey(value) {
  const list = tokens(value).filter((t) => !NOISE_WORDS.has(t));
  return list.sort().join(" ");
}

function namesOf(marker) {
  return [marker.name, marker.name_ar, ...(Array.isArray(marker.aliases) ? marker.aliases : [])].filter(Boolean);
}

/** Lookup tables for name / alias matching. */
export function buildMarkerIndex(markers) {
  const exact = new Map();
  const loose = new Map();
  for (const m of catalogueMarkers(markers)) {
    for (const n of namesOf(m)) {
      const k = nameKey(n);
      if (k && !exact.has(k)) exact.set(k, m);
      const l = looseKey(n);
      if (l && !loose.has(l)) loose.set(l, m);
    }
  }
  return { exact, loose, markers };
}

/** The catalogue marker a printed / typed name refers to, or null. Never guesses beyond the aliases. */
export function matchMarker(name, indexOrMarkers) {
  const index = indexOrMarkers?.exact ? indexOrMarkers : buildMarkerIndex(indexOrMarkers || []);
  if (!name) return null;
  const k = nameKey(name);
  if (k && index.exact.has(k)) return index.exact.get(k);
  const l = looseKey(name);
  if (l && index.loose.has(l)) return index.loose.get(l);
  // "Creatinine (serum)" / "Vitamin D (25-OH) - total": try without the bracketed part.
  const stripped = String(name).replace(/\([^)]*\)/g, " ").trim();
  if (stripped && stripped !== name) return matchMarker(stripped, index);
  return null;
}

/** Search across names and aliases (English and Arabic). */
export function markerMatchesSearch(marker, query) {
  const q = nameKey(query);
  if (!q) return true;
  return namesOf(marker).some((n) => nameKey(n).includes(q));
}

/**
 * The marker a saved result belongs to: its stored marker id, else its name
 * or an alias. Results that match nothing stay uncategorized.
 */
export function markerForResult(result, markers, index) {
  if (!result) return null;
  const byId = (markers || []).find((m) => m.id === result.marker_id);
  if (byId) return byId;
  return matchMarker(result.marker_name, index || buildMarkerIndex(markers || []));
}

// ------------------------------------------------------------------ units

// Laboratories spell the same scale many ways. Every unit is folded to a
// normalised key, keys that mean the same scale share one canonical name, and
// "Thousands / cmm", "10^3/uL" and "x10^9/L" all come out as the catalogue's
// x10^9/L. A raw count per microlitre ("4380 /cmm", "6500 cells/uL") is divided
// into the catalogue's cell-count base.
const UNIT_GROUPS = [
  ["x10^9/L", "10^9/l", "x10^3/ul", "10^3/ul", "x10^3/mm3", "10^3/mm3", "k/ul", "thou/ul", "thousand/ul", "thousands/ul", "giga/l", "g/l(cells)", "x1000/ul", "x103/ul", "103/ul", "x109/l", "109/l"],
  ["x10^12/L", "10^12/l", "x10^6/ul", "10^6/ul", "x10^6/mm3", "m/ul", "mill/ul", "million/ul", "millions/ul", "x106/ul", "106/ul", "x1012/l", "1012/l"],
  ["uIU/mL", "uu/ml", "miu/l", "mu/l", "μiu/ml"],
  ["mmol/L", "meq/l"],
  ["ug/dL", "mcg/dl"],
  ["ug/L", "mcg/l", "ng/ml"],
  ["mL/min/1.73m2", "ml/min/1.73m^2", "ml/min/1.73m²", "ml/min/1.73", "ml/min"],
  ["mm/hr", "mm/h", "mm/1sthr", "mm/1sthour"],
  ["IU/mL", "u/ml", "ku/l"],
  ["U/L", "iu/l"],
  ["index", "ratio"],
];

/** Counts printed per microlitre: "/cmm", "/mm3", "/uL", "cells/uL". */
const RAW_COUNT_KEYS = new Set(["/ul", "ul", "cells/ul", "cell/ul", "no/ul", "count/ul", "rpc/ul"]);
/** The two cell-count bases the catalogue uses, and the factor from a raw count. */
const CELL_BASES = { perBillion: "x109/l", perTrillion: "x1012/l" };
const RAW_TO_CELL_BASE = { [CELL_BASES.perBillion]: 1 / 1000, [CELL_BASES.perTrillion]: 1 / 1000000 };

function unitKey(unit) {
  return fold(unit)
    .replace(/\s+/g, "")
    .replace(/[×*]/g, "x")
    .replace(/\^/g, "")
    .replace(/³/g, "3")
    .replace(/²/g, "2")
    .replace(/(cumm|cmm|cu\.?mm|mm3)/g, "ul")
    .replace(/mcg/g, "ug")
    .replace(/^10/, "x10");
}

const UNIT_CANON = new Map();
for (const group of UNIT_GROUPS) {
  const canon = unitKey(group[0]);
  for (const spelling of group) {
    const k = unitKey(spelling);
    if (k) UNIT_CANON.set(k, canon);
  }
}

/** The catalogue-scale name of a printed unit, or its normalised key when unknown. */
export function canonicalUnit(unit) {
  const k = unitKey(unit);
  if (!k) return "";
  return UNIT_CANON.get(k) || k;
}

/** True when two printed units mean the same measurement scale. */
export function unitsMatch(a, b) {
  const ka = canonicalUnit(a);
  return Boolean(ka) && ka === canonicalUnit(b);
}

/**
 * The factor that turns a printed unit into the catalogue unit, or null when the
 * two are not the same measurement — then nothing is converted and the member is
 * asked to check the unit instead.
 */
export function unitFactor(printed, target) {
  const kp = unitKey(printed);
  const kt = unitKey(target);
  if (!kp || !kt) return null;
  if (kp === kt) return 1;
  const ct = canonicalUnit(target);
  if (canonicalUnit(printed) === ct) return 1;
  if (RAW_COUNT_KEYS.has(kp) && RAW_TO_CELL_BASE[ct] != null) return RAW_TO_CELL_BASE[ct];
  return null;
}

/**
 * A printed value in the catalogue unit, with the printed form kept for display.
 * Returns null when the unit is unknown or belongs to another measurement.
 */
export function convertToCatalogueUnit(value, printed, target) {
  const factor = unitFactor(printed, target);
  const v = Number(value);
  if (factor == null || !Number.isFinite(v)) return null;
  return {
    value: Number((v * factor).toPrecision(12)),
    factor,
    printedValue: v,
    printedUnit: printed || "",
    unit: target
  };
}

/** True for a percentage ("%", "pct", "Percent Values"). */
export function unitIsPercent(unit) {
  const k = unitKey(unit);
  return k === "%" || k === "percent" || k === "pct" || k === "pc" || k === "proportion";
}

/** True for a cell count in any of its printed spellings. */
export function unitIsCellCount(unit) {
  const k = unitKey(unit);
  if (!k) return false;
  if (RAW_COUNT_KEYS.has(k)) return true;
  const c = UNIT_CANON.get(k);
  return c === CELL_BASES.perBillion || c === CELL_BASES.perTrillion;
}

/** Units offered for a marker on manual entry: the catalogue unit first. */
export function unitOptions(marker) {
  if (!marker) return [];
  const list = [marker.unit, ...(Array.isArray(marker.alt_units) ? marker.alt_units : [])].filter(Boolean);
  return [...new Set(list)];
}

// ------------------------------------------------------------------ standard ranges

const num = (v) => (v === "" || v == null || !Number.isFinite(Number(v)) ? null : Number(v));

/**
 * The standard (default) reference limits for a marker and the member's sex.
 * reason: "ok" | "none" (no default for this marker) | "gender" (sex needed
 * but missing) | "notApplicable" (e.g. a male-only marker for a woman).
 */
export function standardLimitsFor(marker, gender) {
  if (!marker) return { lower: null, upper: null, reason: "none" };
  const sex = gender === "female" ? "female" : gender === "male" ? "male" : null;
  if (marker.applies_to === "male" && sex === "female") return { lower: null, upper: null, reason: "notApplicable" };
  if (marker.sex_specific && !sex) return { lower: null, upper: null, reason: "gender" };
  const useFemale = marker.sex_specific && sex === "female";
  let lower = num(useFemale ? marker.female_lower : marker.male_lower);
  let upper = num(useFemale ? marker.female_upper : marker.male_upper);
  // Rows saved before the catalogue only had the single optimal range.
  if (lower == null && upper == null && !marker.sex_specific && !marker.catalogue_key) {
    lower = num(marker.optimal_lower);
    upper = num(marker.optimal_upper);
  }
  if (lower == null && upper == null) return { lower: null, upper: null, reason: "none" };
  return { lower, upper, reason: "ok" };
}

/** Standard limits for a result, only when its unit is the catalogue unit. */
export function standardLimitsForUnit(marker, gender, unit) {
  if (!marker) return { lower: null, upper: null, reason: "none" };
  if (unit != null && unit !== "" && !unitsMatch(unit, marker.unit)) return { lower: null, upper: null, reason: "unit" };
  return standardLimitsFor(marker, gender);
}

// ------------------------------------------------------------------ grouping & counts

/**
 * Groups items into Category > Sub-category > group in catalogue order.
 * getGroup(item) -> { category, subcategory, group }. Empty groups are never returned.
 * Other / Uncategorized always comes last.
 * Each sub-category carries `items` (everything in it) and `groups` (the same
 * items split by their third-level group, ungrouped first).
 */
export function groupByCategory(items, getGroup) {
  const buckets = new Map();
  for (const item of items || []) {
    const g = getGroup(item) || {};
    const category = cleanCategory(g.category);
    const subcategory = category === OTHER_CATEGORY ? null : g.subcategory || null;
    const subKey = subcategory || "";
    const groupKey = subcategory ? g.group || item?.group_key || null : null;
    if (!buckets.has(category)) buckets.set(category, new Map());
    const subs = buckets.get(category);
    if (!subs.has(subKey)) subs.set(subKey, new Map());
    const groups = subs.get(subKey);
    const gKey = groupKey || "";
    if (!groups.has(gKey)) groups.set(gKey, []);
    groups.get(gKey).push(item);
  }
  return [...buckets.entries()]
    .sort((a, b) => categoryInfo(a[0]).order - categoryInfo(b[0]).order)
    .map(([category, subs]) => ({
      category,
      subcategories: [...subs.entries()]
        .sort((a, b) => subOrder(category, a[0] || null) - subOrder(category, b[0] || null) || a[0].localeCompare(b[0]))
        .map(([key, groups]) => ({
          key: key || null,
          items: [...groups.values()].flat(),
          groups: [...groups.entries()]
            .sort(
              (a, b) =>
                subgroupOrder(category, key || null, a[0] || null) - subgroupOrder(category, key || null, b[0] || null) ||
                String(a[0] || "").localeCompare(String(b[0] || ""))
            )
            .map(([gKey, gItems]) => ({ key: gKey || null, items: gItems })),
        })),
    }));
}

/** Group of a marker or a result. */
export function groupOf(item) {
  return { category: item?.category, subcategory: item?.subcategory, group: item?.group_key || null };
}

/**
 * Status counts over the catalogue: total is always the catalogue size, and a
 * family (a cell type with an absolute count and a percentage) counts once.
 * Accepts marker rows or the units from catalogueUnits.
 * statusOf(unitOrMarker) -> OPTIMAL | SLIGHTLY_OUTSIDE | NEEDS_ATTENTION | NOT_TESTED
 */
export function catalogueCounts(input, statusOf) {
  const units = Array.isArray(input) && input[0]?.members ? input : catalogueUnits(input);
  const empty = () => ({ total: 0, tested: 0, OPTIMAL: 0, SLIGHTLY_OUTSIDE: 0, NEEDS_ATTENTION: 0, NOT_TESTED: 0, outOfRange: 0 });
  const overall = empty();
  const byCategory = Object.fromEntries(CATALOGUE_CATEGORY_KEYS.map((k) => [k, empty()]));
  for (const unit of units) {
    const status = statusOf(unit) || "NOT_TESTED";
    const category = unit.marker?.category;
    for (const bucket of [overall, byCategory[category]]) {
      if (!bucket) continue;
      bucket.total += 1;
      bucket[status] = (bucket[status] || 0) + 1;
      if (status !== "NOT_TESTED") bucket.tested += 1;
      if (status === "SLIGHTLY_OUTSIDE" || status === "NEEDS_ATTENTION") bucket.outOfRange += 1;
    }
  }
  return { overall, byCategory };
}

// ------------------------------------------------------------------ families

/** The family a marker belongs to ("neutrophils"), or null for standalone markers. */
export function familyKeyOf(marker) {
  return marker?.family_key || null;
}

/**
 * Family index: family key -> { absolute, percent, members }. Built once per
 * marker list so extraction and review can find the other form of a cell type.
 */
export function buildFamilyIndex(markers) {
  const index = new Map();
  for (const m of catalogueMarkers(markers)) {
    const key = familyKeyOf(m);
    if (!key) continue;
    let entry = index.get(key);
    if (!entry) {
      entry = { key, absolute: null, percent: null, members: [] };
      index.set(key, entry);
    }
    entry.members.push(m);
    if (m.marker_form === "absolute" && !entry.absolute) entry.absolute = m;
    if (m.marker_form === "percent" && !entry.percent) entry.percent = m;
  }
  return index;
}

/**
 * One entry per marker as the member sees and counts it: a standalone marker, or
 * one cell type whose absolute count and percentage are shown together (the
 * absolute count first). A family is ONE marker in every total.
 */
export function catalogueUnits(markers) {
  const units = [];
  const byFamily = new Map();
  for (const m of catalogueMarkers(markers)) {
    const key = familyKeyOf(m);
    if (!key) {
      units.push({ kind: "marker", key: m.id, marker: m, members: [m], absolute: null, percent: null });
      continue;
    }
    let unit = byFamily.get(key);
    if (!unit) {
      unit = { kind: "family", key, marker: m, members: [], absolute: null, percent: null };
      byFamily.set(key, unit);
      units.push(unit);
    }
    unit.members.push(m);
    if (m.marker_form === "absolute" && !unit.absolute) unit.absolute = m;
    if (m.marker_form === "percent" && !unit.percent) unit.percent = m;
  }
  for (const unit of units) {
    if (unit.kind === "family") unit.marker = unit.absolute || unit.percent || unit.members[0];
  }
  return units;
}

/**
 * The result a unit is counted by. A family is counted by its newest result, and
 * when the absolute count and the percentage come from the same report the
 * absolute count wins; a percentage on its own still counts.
 */
export function countingResultFor(unit, history) {
  if (!unit) return null;
  if (unit.kind !== "family") {
    const list = history?.get(unit.marker?.id);
    return list && list.length ? { result: list[list.length - 1], marker: unit.marker } : null;
  }
  let best = null;
  for (const m of unit.members) {
    const list = history?.get(m.id);
    if (!list || !list.length) continue;
    const r = list[list.length - 1];
    const chronology = best ? compareResultsChronologically(r, best.result) : 1;
    const sameDayAndSlot = best && r.test_date === best.result.test_date && resultSortMinutes(r) === resultSortMinutes(best.result);
    const replace = !best || (sameDayAndSlot
      ? m.marker_form === "absolute" && best.marker.marker_form !== "absolute"
      : chronology > 0);
    if (replace) best = { result: r, marker: m };
  }
  return best ? { result: best.result, marker: best.marker } : null;
}

/** The status of a unit: the status of its counting result, or NOT_TESTED. */
export function unitStatus(unit, history) {
  const counting = countingResultFor(unit, history);
  return counting ? statusForResult(counting.result, counting.marker) : "NOT_TESTED";
}

/** Which member of a family is the counting one; every other one is "supporting". */
export function familyRoles(unit, history) {
  const roles = new Map();
  const counting = countingResultFor(unit, history);
  for (const m of unit?.members || []) roles.set(m.id, "supporting");
  if (counting?.marker?.id) roles.set(counting.marker.id, "counting");
  return roles;
}

/** The family name without its "(Absolute)" / "(%)" ending ("Neutrophils"). */
export function formlessName(name) {
  return String(name || "").replace(/\s*[(（](Absolute|مطلقة|%|٪)[)）]\s*$/, "").trim();
}

/** The family name without its "(Absolute)" / "(%)" ending ("Neutrophils"). */
export function unitLabel(unit, lang = "en") {
  if (!unit?.marker) return "";
  const base = unit.kind === "family" ? unit.absolute || unit.percent || unit.marker : unit.marker;
  const name = lang === "ar" ? base.name_ar || base.name : base.name;
  if (unit.kind !== "family") return name;
  return formlessName(name) || name;
}

// ------------------------------------------------------------------ results

const byDateAsc = compareResultsChronologically;

/**
 * Links a member's results to the catalogue.
 * - history / latest: per catalogue marker id (oldest -> newest history)
 * - customMarkers: results the catalogue doesn't have, grouped by printed name
 *   into "virtual" markers (id "custom:<name>") under the group the member chose
 *   or Other / Uncategorized. They are shown but never counted in totals.
 */
export function linkResults(markers, results) {
  const index = buildMarkerIndex(markers || []);
  const byId = new Map((markers || []).map((m) => [m.id, m]));
  const history = new Map();
  const customs = new Map();
  const markerIdOfResult = new Map();

  for (const r of results || []) {
    const m = byId.get(r.marker_id) || matchMarker(r.marker_name, index);
    if (m && isCatalogueMarker(m)) {
      if (!history.has(m.id)) history.set(m.id, []);
      history.get(m.id).push(r);
      markerIdOfResult.set(r.id, m.id);
      continue;
    }
    const id = `custom:${nameKey(r.marker_name) || "test"}`;
    if (!customs.has(id)) {
      const category = cleanCategory(m ? m.category : r.category || OTHER_CATEGORY);
      customs.set(id, {
        id,
        custom: true,
        name: r.marker_name || "",
        subtitle: "",
        category,
        subcategory: category === OTHER_CATEGORY ? null : cleanSubcategory(category, r.subcategory),
        unit: r.unit || m?.unit || "",
        catalogue_key: null,
        good_direction: m?.good_direction || "neutral",
        display_order: 10000,
      });
      history.set(id, []);
    }
    history.get(id).push(r);
    markerIdOfResult.set(r.id, id);
  }

  const latest = new Map();
  for (const [id, list] of history) {
    list.sort(byDateAsc);
    latest.set(id, list[list.length - 1]);
  }
  return {
    history,
    latest,
    customMarkers: sortMarkers([...customs.values()]),
    markerIdOf: (r) => markerIdOfResult.get(r?.id) || null,
  };
}

/** Rebuilds a virtual marker from its id ("custom:<name>") and the member's results. */
export function customMarkerFromResults(id, markers, results) {
  return linkResults(markers, results).customMarkers.find((m) => m.id === id) || null;
}

// ---------------------------------------------------------------------------
// Editing standard reference ranges (admin Settings → Standard Reference Ranges)

const RANGE_FIELDS = ["male_lower", "male_upper", "female_lower", "female_upper"];

/**
 * Validates an edited standard range for one marker and returns the row to
 * save. Blank = no limit on that side. Sex-specific markers keep separate male
 * and female limits; other markers use one range for everyone.
 * Returns { ok: true, row } or { ok: false, error }.
 */
export function normalizeRangeInput(marker, input = {}) {
  const read = (key) => {
    const raw = input[key];
    if (raw === "" || raw == null) return { value: null };
    const n = Number(raw);
    if (!Number.isFinite(n)) return { error: "Limits must be numbers" };
    if (n < 0) return { error: "Limits can't be negative" };
    return { value: n };
  };
  const values = {};
  for (const key of RANGE_FIELDS) {
    const r = read(key);
    if (r.error) return { ok: false, error: r.error };
    values[key] = r.value;
  }
  if (!marker?.sex_specific) {
    // One range for everyone: female mirrors male.
    values.female_lower = values.male_lower;
    values.female_upper = values.male_upper;
  }
  for (const sex of ["male", "female"]) {
    const lo = values[`${sex}_lower`];
    const hi = values[`${sex}_upper`];
    if (lo != null && hi != null && lo > hi) return { ok: false, error: "The lower limit must not be above the upper limit" };
  }
  return {
    ok: true,
    row: {
      ...values,
      // The single range older screens read; empty for sex-specific markers.
      optimal_lower: marker?.sex_specific ? null : values.male_lower,
      optimal_upper: marker?.sex_specific ? null : values.male_upper
    }
  };
}

/** The original catalogue default range for a marker, as a row to save. */
export function defaultRangeRow(marker) {
  const res = normalizeRangeInput(marker, {
    male_lower: marker?.default_male_lower,
    male_upper: marker?.default_male_upper,
    female_lower: marker?.default_female_lower,
    female_upper: marker?.default_female_upper
  });
  return res.ok ? res.row : null;
}

/** True when the marker's current range differs from its catalogue default. */
export function rangeIsEdited(marker) {
  const def = defaultRangeRow(marker);
  if (!def) return false;
  return RANGE_FIELDS.some((key) => num(marker?.[key]) !== def[key]);
}
