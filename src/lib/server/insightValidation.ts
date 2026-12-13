function stringsIn(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(stringsIn);
  if (value && typeof value === "object") return Object.entries(value)
    .filter(([key]) => !["marker", "markerId", "markerAr", "name", "nameAr", "category", "direction"].includes(key))
    .flatMap(([, entry]) => stringsIn(entry));
  return [];
}

export function insightHasWrongLanguage(payload: unknown, language: string) {
  const text = stringsIn(payload).join(" ");
  const arabic = (text.match(/[\u0600-\u06ff]/g) || []).length;
  const latin = (text.match(/[A-Za-z]/g) || []).length;
  if (language === "ar") return arabic < 40 || arabic < latin * 0.35;
  return latin < 40 || arabic > Math.max(8, latin * 0.08);
}

export function validMarkerNarrative(value: any) {
  return Boolean(value && Array.isArray(value.insights) && value.insights.length > 0 && value.insights.every((item: unknown) => typeof item === "string"));
}

export function validCollectiveNarrative(value: any) {
  return Boolean(
    value && typeof value.overview === "string" &&
    ["education", "factors", "lifestyle", "history", "relatedMarkers", "questions", "followUp", "monitorNext", "dataQualityNotes"]
      .every((key) => Array.isArray(value[key])) &&
    value.questions.length >= 3 && value.questions.length <= 5
  );
}
