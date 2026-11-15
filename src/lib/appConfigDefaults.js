// Defaults and normalisation for the app-wide configuration that the Admin Portal
// edits. Published values live in the AppConfig entity; drafts in AppConfigDraft.

export const DEFAULT_THEME = {
  primary: "#00B2A4",
  accent: "#2563EB",
  navy: "#0B172E",
  background: "#F9FAFB",
  surface: "#FFFFFF",
  radius: 16
};

export const DEFAULT_CONTACT = {
  address: "",
  email: "",
  phone: "",
  whatsapp: "",
  facebook: "https://www.facebook.com/profile.php?id=61596147811414",
  website: "www.Biomira-eg.com"
};

export const DEFAULT_CONTENT = {
  app_name: "Biomira",
  tagline: "Your Health in Perspective",
  dashboard_note: "",
  support_note: "Need help? Contact our support team."
};

// The dashboard blocks an admin can show, hide, rename and reposition.
export const SECTION_DEFS = [
  { key: "report_counter", label: "Reports Counter" },
  { key: "health_score", label: "Health Score" },
  { key: "status_legend", label: "Status Legend" },
  { key: "stat_tiles", label: "Status Tiles" },
  { key: "categories", label: "Category Breakdown" },
  { key: "priority_focus", label: "Priority Focus" },
  { key: "recent_changes", label: "Recent Changes" },
  { key: "coverage", label: "Coverage & Next Action" },
  { key: "doctor_report", label: "Doctor Report" }
];

export const DEFAULT_CONFIG = {
  theme: DEFAULT_THEME,
  contact: DEFAULT_CONTACT,
  content: DEFAULT_CONTENT,
  sections: SECTION_DEFS.map((section, index) => ({
    ...section,
    visible: true,
    order: index
  }))
};

export function normalizeConfig(raw) {
  const source = raw && typeof raw === "object" ? raw : {};
  const savedSections = Array.isArray(source.sections) ? source.sections : [];

  const builtIn = SECTION_DEFS.map((def, index) => {
    const saved = savedSections.find((item) => item?.key === def.key);
    const order = Number(saved?.order);
    return {
      key: def.key,
      label: (saved?.label && String(saved.label).trim()) || def.label,
      visible: saved ? saved.visible !== false : true,
      order: Number.isFinite(order) ? order : index
    };
  });

  // Sections an admin created themselves: they carry their own title and text
  // (English + Arabic) and are rendered as a plain text card on the dashboard.
  const custom = savedSections
    .filter((saved) => saved?.key && !SECTION_DEFS.some((def) => def.key === saved.key))
    .map((saved, index) => {
      const order = Number(saved.order);
      return {
        key: String(saved.key),
        custom: true,
        label: saved.label || "Section",
        label_ar: saved.label_ar || "",
        body: saved.body || "",
        body_ar: saved.body_ar || "",
        visible: saved.visible !== false,
        order: Number.isFinite(order) ? order : SECTION_DEFS.length + index
      };
    });

  const sections = [...builtIn, ...custom].sort((a, b) => a.order - b.order);

  return {
    theme: { ...DEFAULT_THEME, ...(source.theme || {}) },
    contact: { ...DEFAULT_CONTACT, ...(source.contact || {}) },
    content: { ...DEFAULT_CONTENT, ...(source.content || {}) },
    sections
  };
}