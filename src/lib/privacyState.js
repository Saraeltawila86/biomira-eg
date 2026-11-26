// Small shared store for the signed-in member's AI consent, so AI buttons can
// hide immediately when consent is withdrawn. The server enforces it as well.
import { useSyncExternalStore } from "react";

let aiAllowed = true;
const listeners = new Set();

export function setAiAllowed(value) {
  aiAllowed = Boolean(value);
  listeners.forEach((l) => l());
}

export function useAiAllowed() {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => aiAllowed,
    () => true
  );
}
