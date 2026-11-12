// Loads the biomarker catalogue once per page and shares it between screens.
import { useEffect, useMemo, useState } from "react";
import { api } from "@/api/client";
import { buildMarkerIndex, catalogueMarkers, sortMarkers } from "./catalogue";

let cache = null;
const listeners = new Set();

/** Every marker row (catalogue + kept old ones), in catalogue order. */
export function loadMarkers({ force = false } = {}) {
  if (!cache || force) {
    cache = api.entities.Marker.list("display_order", 1000)
      .then(sortMarkers)
      .catch((err) => {
        cache = null;
        throw err;
      });
  }
  return cache;
}

/** Call after the standard ranges change so every screen re-reads them. */
export function invalidateMarkers() {
  cache = null;
  listeners.forEach((fn) => fn());
}

/** { markers (all rows), catalogue (counted markers), index, loading } */
export function useCatalogue() {
  const [markers, setMarkers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const bump = () => setVersion((v) => v + 1);
    listeners.add(bump);
    return () => listeners.delete(bump);
  }, []);

  useEffect(() => {
    let alive = true;
    loadMarkers()
      .then((list) => alive && setMarkers(list))
      .catch(() => alive && setMarkers([]))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [version]);

  const catalogue = useMemo(() => catalogueMarkers(markers), [markers]);
  const index = useMemo(() => buildMarkerIndex(markers), [markers]);
  return { markers, catalogue, index, loading };
}
