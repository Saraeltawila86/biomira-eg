// Tolerant patient-name comparison for lab reports.
// Ignores case, honorifics/titles, word order, Arabic diacritics and common
// spelling or transliteration differences (Mohamed / Muhammad, إبراهيم / ابراهيم).

const TITLES = [
  "dr", "mr", "mrs", "ms", "miss", "prof", "professor", "eng", "capt", "sir", "madam", "master",
  "د", "دكتور", "دكتوره", "الدكتور", "الدكتوره", "دكتورة", "مهندس", "السيد", "السيده", "الانسه", "استاذ", "أستاذ", "الحاج", "الحاجه"
];

const ARABIC_FOLD = [
  [/[\u064B-\u0652\u0670\u0640]/g, ""], // diacritics + tatweel
  [/[إأآٱا]/g, "ا"],
  [/[ىي]/g, "ي"],
  [/[ةه]/g, "ه"],
  [/[ؤو]/g, "و"],
  [/[ئي]/g, "ي"]
];

const LATIN_FOLD = [
  [/ph/g, "f"],
  [/ou/g, "u"],
  [/oo/g, "u"],
  [/ee/g, "i"],
  [/ea/g, "i"],
  [/ai/g, "i"],
  [/sh/g, "s"],
  [/kh/g, "k"],
  [/dh/g, "d"],
  [/th/g, "t"],
  [/gh/g, "g"],
  [/ck/g, "k"],
  [/q/g, "k"],
  [/c(?=[aou])/g, "k"],
  [/[yw]/g, "i"],
  [/j/g, "g"]
];

const VOWELS = /[aeiou]/g;

function fold(value) {
  let s = String(value || "").toLowerCase().trim();
  for (const [re, to] of ARABIC_FOLD) s = s.replace(re, to);
  for (const [re, to] of LATIN_FOLD) s = s.replace(re, to);
  return s;
}

function tokens(value) {
  return fold(value)
    .replace(/[^\p{L}\s]/gu, " ")
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .filter((t) => !TITLES.includes(t));
}

// Consonant skeleton: drops vowels so transliteration variants collapse
// (mohamed / muhammad -> mhmd).
function skeleton(token) {
  const s = token.replace(VOWELS, "");
  return s.length >= 2 ? s : token;
}

function editDistance(a, b) {
  const m = a.length;
  const n = b.length;
  if (!m || !n) return Math.max(m, n);
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
    prev = cur;
  }
  return prev[n];
}

function tokenMatches(a, b) {
  if (a === b) return true;
  if (skeleton(a) === skeleton(b)) return true;
  const longest = Math.max(a.length, b.length);
  if (longest < 4) return false;
  if (a.startsWith(b) || b.startsWith(a)) return true;
  return editDistance(a, b) <= (longest >= 8 ? 2 : 1);
}

/**
 * Compares the name printed on a report with the profile name.
 * Returns null when either name is missing (nothing to compare),
 * true when they look like the same person, false on a likely mismatch.
 */
export function namesLikelyMatch(reportName, profileName) {
  const a = tokens(reportName);
  const b = tokens(profileName);
  if (!a.length || !b.length) return null;

  const matched = a.filter((ta) => b.some((tb) => tokenMatches(ta, tb))).length;
  if (matched === 0) return false;
  if (matched === a.length) return true;
  // Partial match still counts when a couple of names line up.
  return matched >= Math.min(2, a.length, b.length);
}