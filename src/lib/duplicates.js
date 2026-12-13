import { sameDayMeasurementsConflict } from "./resultTime";

export function duplicateKey(result, fallbackDate = "") {
  const markerId = result?.marker_id || "";
  const date = String(fallbackDate || result?.test_date || "").slice(0, 10);
  return markerId && date ? `${markerId}|${date}` : "";
}

function conflictingPair(key, left, right) {
  if (!sameDayMeasurementsConflict(left.result, right.result)) return null;
  return { key, a: left.result, b: right.result, aIncoming: left.incoming, bIncoming: right.incoming };
}

/** Same marker/date pairs whose exact time or named period does not distinguish them. */
export function duplicatePairs(incoming = [], saved = [], fallbackDate = "") {
  const all = [
    ...(incoming || []).map((result) => ({ result: { ...result, test_date: fallbackDate || result.test_date }, incoming: true })),
    ...(saved || []).map((result) => ({ result, incoming: false })),
  ];
  const groups = new Map();
  for (const entry of all) {
    const key = duplicateKey(entry.result);
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(entry);
  }
  const pairs = [];
  for (const [key, rows] of groups) {
    for (let i = 0; i < rows.length - 1; i++) {
      for (let j = i + 1; j < rows.length; j++) {
        // Existing/existing pairs are reviewed on All Health Markers, not while saving a new report.
        if (!rows[i].incoming && !rows[j].incoming) continue;
        const pair = conflictingPair(key, rows[i], rows[j]);
        if (pair) pairs.push(pair);
      }
    }
  }
  return pairs;
}

export function existingDuplicateGroups(results = []) {
  const groups = new Map();
  for (const result of results) {
    const key = duplicateKey(result);
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(result);
  }
  return [...groups.entries()].map(([key, rows]) => {
    const pairs = [];
    for (let i = 0; i < rows.length - 1; i++) {
      for (let j = i + 1; j < rows.length; j++) {
        const pair = conflictingPair(key, { result: rows[i], incoming: false }, { result: rows[j], incoming: false });
        if (pair) pairs.push(pair);
      }
    }
    const ids = new Set(pairs.flatMap((pair) => [pair.a.id, pair.b.id]));
    return { key, rows: rows.filter((row) => ids.has(row.id)), pairs };
  }).filter((group) => group.pairs.length > 0);
}

export function resultRowId(result) {
  return result?.id || `new:${result?._row ?? ""}`;
}

export function sameIdenticalReportResult(a, b) {
  return Boolean(
    sameDayMeasurementsConflict(a, b) &&
    a?.attachment_url && a.attachment_url === b?.attachment_url &&
    Number(a?.value) === Number(b?.value) && String(a?.unit || "") === String(b?.unit || "")
  );
}
