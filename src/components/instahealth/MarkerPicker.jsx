import { useMemo, useState } from "react";
import { ChevronDown, Search, X } from "lucide-react";
import {
  CATALOGUE_CATEGORY_KEYS, catalogueMarkers, catalogueUnits, categoryLabel, groupByCategory, groupOf,
  markerMatchesSearch, unitLabel
} from "@/lib/catalogue";
import { useI18n } from "@/lib/i18n";
import MarkerIcon from "./MarkerIcon";
import CategoryBadge from "./CategoryBadge";
import { CategoryHeader, GroupHeader, SubcategoryHeader } from "./GroupHeaders";

/**
 * Biomarker picker: a button that opens a searchable list grouped by
 * Category > Sub-category > group. Search understands names and aliases (EN / AR).
 * A cell type with an absolute count and a percentage appears once; picking it
 * selects the absolute count, and the form can be switched in the entry form.
 */
export default function MarkerPicker({ markers, value, onChange, placeholder }) {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const units = useMemo(() => catalogueUnits(catalogueMarkers(markers)), [markers]);
  const selected = units.find((u) => u.members.some((m) => m.id === value)) || null;

  const filtered = units.filter(
    (u) => (category === "all" || u.marker.category === category) && u.members.some((m) => markerMatchesSearch(m, query))
  );
  const groups = groupByCategory(filtered, (u) => groupOf(u.marker));

  const pick = (m) => {
    onChange(m);
    setOpen(false);
    setQuery("");
  };

  const unitText = (u) =>
    u.kind === "family"
      ? [u.absolute?.unit, u.percent?.unit].filter(Boolean).join(" · ")
      : u.marker.unit;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-1.5 w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-sm flex items-center gap-2.5 text-start focus:outline-none focus:ring-2 focus:ring-primary"
      >
        {selected ? (
          <>
            <MarkerIcon marker={selected.marker} size="sm" />
            <span className="flex-1 min-w-0">
              <span className="block font-semibold text-slate-900 truncate">{unitLabel(selected, lang)}</span>
              <CategoryBadge category={selected.marker.category} subcategory={selected.marker.subcategory} className="mt-0.5" />
            </span>
            <span className="text-xs font-medium text-primary shrink-0">{t("manual.change")}</span>
          </>
        ) : (
          <>
            <span className="flex-1 text-slate-400 py-0.5">{placeholder || t("manual.pickMarker")}</span>
            <ChevronDown className="w-4 h-4 text-slate-400" />
          </>
        )}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="relative w-full max-w-[430px] bg-white rounded-t-3xl h-[85vh] flex flex-col">
            <div className="px-4 pt-4 pb-3 border-b border-slate-100">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">{t("manual.pickMarker")}</h2>
                <button onClick={() => setOpen(false)} className="p-1 text-slate-400" aria-label="Close">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <label className="mt-3 flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2">
                <Search className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t("catalogue.search")}
                  className="flex-1 min-w-0 text-sm focus:outline-none bg-transparent"
                />
              </label>
              <div className="flex gap-2 mt-3 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
                {["all", ...CATALOGUE_CATEGORY_KEYS].map((key) => (
                  <button
                    key={key}
                    onClick={() => setCategory(key)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border ${
                      category === key ? key === "all" ? "bg-primary text-primary-foreground border-primary" : "bg-accent border-primary" : "bg-white text-slate-500 border-slate-200"
                    }`}
                  >
                    {key === "all" ? t("catalogue.all") : <span className="text-category-label">{categoryLabel(key, lang)}</span>}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
              {groups.length === 0 && <p className="text-sm text-slate-400 text-center py-10">{t("catalogue.noMatch")}</p>}
              {groups.map((g) => (
                <section key={g.category}>
                  <CategoryHeader category={g.category} className="mb-2" />
                  <div className="space-y-3">
                    {g.subcategories.map((s) => (
                      <div key={s.key || "none"} className="space-y-2">
                        <SubcategoryHeader category={g.category} subcategory={s.key} className="mb-1" />
                        {s.groups.map((gr) => (
                          <div key={gr.key || "none"} className="space-y-1">
                            {gr.key && (
                              <GroupHeader category={g.category} subcategory={s.key} group={gr.key} className="mb-1" />
                            )}
                            <div className="rounded-xl border border-slate-100 divide-y divide-slate-50">
                              {gr.items.map((u) => (
                                <button
                                  key={u.key}
                                  onClick={() => pick(u.marker)}
                                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-start hover:bg-slate-50 ${
                                    u.members.some((m) => m.id === value) ? "bg-primary/5" : ""
                                  }`}
                                >
                                  <MarkerIcon marker={u.marker} size="sm" />
                                  <span className="flex-1 min-w-0">
                                    <span className="block text-sm font-medium text-slate-900 truncate" dir="auto">
                                      {unitLabel(u, lang)}
                                    </span>
                                    <span className="block text-[11px] text-slate-400 truncate" dir="auto">
                                      {u.kind === "family"
                                        ? `${t("scan.formAbsolute")} ${u.absolute?.unit} · ${t("scan.formPercent")} ${u.percent?.unit}`
                                        : (lang === "ar" && u.marker.name_ar ? u.marker.name_ar : u.marker.subtitle)}
                                    </span>
                                  </span>
                                  <span className="text-[11px] text-slate-400 shrink-0">{unitText(u)}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
