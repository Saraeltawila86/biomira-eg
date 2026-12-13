export function duplicateKey(result, fallbackDate = "") {
  const markerId = result?.marker_id || "";
  const date = String(fallbackDate || result?.test_date || "").slice(0, 10);
  return markerId && date ? `${markerId}|${date}` : "";
}

/** Every same-catalogue-marker/date pair. Absolute and percentage forms have different marker IDs. */
export function duplicatePairs(incoming = [], saved = [], fallbackDate = "") {
  const all = [
    ...(incoming || []).map((result) => ({ result, incoming: true })),
    ...(saved || []).map((result) => ({ result, incoming: false })),
  ];
  const groups = new Map();
  for (const entry of all) {
    const key = duplicateKey(entry.result, entry.incoming ? fallbackDate : "");
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(entry);
  }
  const pairs = [];
  for (const [key, rows] of groups) {
    if (rows.length < 2) continue;
    for (let i = 0; i < rows.length - 1; i++) {
      for (let j = i + 1; j < rows.length; j++) {
        // Existing/existing pairs are reviewed on All Health Markers, not while saving a new report.
        if (!rows[i].incoming && !rows[j].incoming) continue;
        pairs.push({ key, a: rows[i].result, b: rows[j].result, aIncoming: rows[i].incoming, bIncoming: rows[j].incoming });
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
  return [...groups.entries()].filter(([, rows]) => rows.length > 1).map(([key, rows]) => ({ key, rows }));
}

export function resultRowId(result) {
  return result?.id || `new:${result?._row ?? ""}`;
}

export function sameIdenticalReportResult(a, b) {
  return Boolean(
    a?.attachment_url && a.attachment_url === b?.attachment_url &&
    Number(a?.value) === Number(b?.value) && String(a?.unit || "") === String(b?.unit || "")
  );
}
