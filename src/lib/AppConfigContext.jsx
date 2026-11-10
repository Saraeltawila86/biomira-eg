import { createContext, useContext, useEffect, useState } from "react";
import { api } from "@/api/client";
import { DEFAULT_CONFIG, normalizeConfig } from "./appConfigDefaults";

const AppConfigContext = createContext({
  config: DEFAULT_CONFIG,
  loading: true,
  isPreview: false,
  refresh: () => {}
});

export const PREVIEW_FLAG_KEY = "biomira_admin_preview";
export const PREVIEW_DRAFT_KEY = "biomira_admin_draft";

function hexToHslTriplet(hex) {
  const clean = String(hex || "").replace("#", "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return `${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

// Published design tokens are written straight onto :root so every existing
// screen picks them up without touching its own styles.
function applyTheme(theme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const asColor = (hex) => (hexToHslTriplet(hex) ? `hsl(${hexToHslTriplet(hex)})` : null);
  const primary = asColor(theme?.primary);
  const navy = asColor(theme?.navy);
  const background = asColor(theme?.background);
  const surface = asColor(theme?.surface);

  if (primary) {
    root.style.setProperty("--primary", primary);
    root.style.setProperty("--ring", primary);
  }
  if (navy) root.style.setProperty("--navy", navy);
  if (background) root.style.setProperty("--background", background);
  if (surface) {
    root.style.setProperty("--card", surface);
    root.style.setProperty("--popover", surface);
  }
  const radius = Number(theme?.radius);
  if (Number.isFinite(radius) && radius > 0) root.style.setProperty("--radius", `${radius}px`);
}

export function AppConfigProvider({ children }) {
  const isPreview =
    typeof window !== "undefined" && sessionStorage.getItem(PREVIEW_FLAG_KEY) === "1";

  const [config, setConfig] = useState(() => {
    if (!isPreview) return DEFAULT_CONFIG;
    try {
      return normalizeConfig(JSON.parse(localStorage.getItem(PREVIEW_DRAFT_KEY) || "{}"));
    } catch {
      return DEFAULT_CONFIG;
    }
  });
  const [loading, setLoading] = useState(!isPreview);

  const refresh = async () => {
    try {
      const res = await api.entities.AppConfig.list("-created_date", 1);
      const record = Array.isArray(res) ? res[0] : res?.items?.[0];
      if (!isPreview) setConfig(normalizeConfig(record?.config || {}));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isPreview) refresh();
  }, []);

  useEffect(() => {
    applyTheme(config.theme);
  }, [config]);

  // Live sync: when an admin publishes, every open session updates immediately.
  useEffect(() => {
    if (isPreview) return;
    const unsubscribe = api.entities.AppConfig.subscribe((event) => {
      if (event.type === "delete") return;
      if (event.data?.config) setConfig(normalizeConfig(event.data.config));
    });
    return unsubscribe;
  }, [isPreview]);

  return (
    <AppConfigContext.Provider value={{ config, loading, isPreview, refresh }}>
      {children}
    </AppConfigContext.Provider>
  );
}

export const useAppConfig = () => useContext(AppConfigContext);