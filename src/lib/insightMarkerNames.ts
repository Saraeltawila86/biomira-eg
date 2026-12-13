type MarkerName = { id?: string; markerId?: string; name?: string; nameAr?: string; marker?: string; markerAr?: string };

/** Preserve English catalogue names even inside Arabic educational prose. */
export function englishInsightMarkerNames<T>(payload: T, markers: MarkerName[]): T {
  const names = markers.map(marker => ({
    id: marker.id || marker.markerId,
    en: marker.name || marker.marker || "",
    ar: marker.nameAr || marker.markerAr || "",
  })).filter(marker => marker.en).sort((a, b) => b.ar.length - a.ar.length);
  const visit = (value: unknown): unknown => {
    if (typeof value === "string") return names.reduce((text, name) => name.ar && name.ar !== name.en ? text.split(name.ar).join(name.en) : text, value);
    if (Array.isArray(value)) return value.map(visit);
    if (value && typeof value === "object") {
      const source = value as Record<string, unknown>;
      const result = Object.fromEntries(Object.entries(source).map(([key, entry]) => [key, visit(entry)]));
      const match = names.find(name => name.id && name.id === source["markerId"]);
      if (match && "marker" in result) result["marker"] = match.en;
      return result;
    }
    return value;
  };
  return visit(payload) as T;
}