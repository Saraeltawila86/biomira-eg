import { useEffect, useMemo, useState } from "react";
import { RotateCcw, Search } from "lucide-react";
import PageHeader from "@/components/admin/PageHeader";
import Panel from "@/components/admin/Panel";
import { resetAllStandardRanges, resetStandardRange, saveStandardRange } from "@/lib/adminClient";
import {
  CATALOGUE_CATEGORY_KEYS, catalogueMarkers, categoryLabel, groupByCategory, groupOf, markerMatchesSearch,
  rangeIsEdited, subcategoryLabel, subgroupLabel
} from "@/lib/catalogue";
import { invalidateMarkers, loadMarkers } from "@/lib/catalogueClient";

const inputClass =
  "w-20 h-9 rounded-lg border border-slate-200 px-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#00B2A4]/30";

const toInput = (v) => (v == null ? "" : String(Number(v)));
const fromMarker = (m) => ({
  male_lower: toInput(m.male_lower),
  male_upper: toInput(m.male_upper),
  female_lower: toInput(m.female_lower),
  female_upper: toInput(m.female_upper)
});
const fmtDefault = (lo, hi) =>
  lo == null && hi == null ? "none" : lo == null ? `< ${Number(hi)}` : hi == null ? `> ${Number(lo)}` : `${Number(lo)} – ${Number(hi)}`;

function RangeRow({ marker, onSaved }) {
  const [form, setForm] = useState(() => fromMarker(marker));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => setForm(fromMarker(marker)), [marker]);

  const dirty = JSON.stringify(form) !== JSON.stringify(fromMarker(marker));
  const edited = rangeIsEdited(marker);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const run = async (fn) => {
    setBusy(true);
    setError("");
    try {
      const { marker: updated } = await fn();
      onSaved(updated);
    } catch (e) {
      setError(e.message || "Could not save");
    } finally {
      setBusy(false);
    }
  };

  const pair = (sex, label) => (
    <div className="flex items-center gap-1.5">
      {label && <span className="text-[11px] text-slate-400 w-12">{label}</span>}
      <input aria-label={`${marker.name} ${label || ""} lower`} inputMode="decimal" value={form[`${sex}_lower`]} onChange={set(`${sex}_lower`)} placeholder="Low" className={inputClass} />
      <span className="text-slate-300">–</span>
      <input aria-label={`${marker.name} ${label || ""} upper`} inputMode="decimal" value={form[`${sex}_upper`]} onChange={set(`${sex}_upper`)} placeholder="High" className={inputClass} />
    </div>
  );

  return (
    <div className="py-3 border-b border-slate-100 last:border-0">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-[180px] flex-1">
          <p className="text-sm font-semibold text-slate-900">
            {marker.name}
            {edited && <span className="ms-2 text-[10px] font-medium px-1.5 py-0.5 rounded bg-amber-50 text-amber-700">Edited</span>}
          </p>
          <p className="text-[11px] text-slate-400">
            {marker.unit} · Default{" "}
            {marker.sex_specific
              ? `M ${fmtDefault(marker.default_male_lower, marker.default_male_upper)} · F ${fmtDefault(marker.default_female_lower, marker.default_female_upper)}`
              : fmtDefault(marker.default_male_lower, marker.default_male_upper)}
            {marker.applies_to === "male" && " · men only"}
          </p>
        </div>
        <div className="space-y-1.5">
          {marker.sex_specific ? (
            <>
              {pair("male", "Male")}
              {pair("female", "Female")}
            </>
          ) : (
            pair("male", "")
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => run(() => saveStandardRange(marker.id, form))}
            disabled={!dirty || busy}
            className="h-9 px-3 rounded-lg bg-[#0B172E] text-white text-xs font-semibold disabled:opacity-40"
          >
            Save
          </button>
          <button
            onClick={() => run(() => resetStandardRange(marker.id))}
            disabled={!edited || busy}
            title="Reset to default"
            className="h-9 px-2.5 rounded-lg border border-slate-200 text-slate-500 text-xs disabled:opacity-40 inline-flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>
      </div>
      {error && <p className="text-xs text-rose-600 mt-1.5">{error}</p>}
    </div>
  );
}

/** Admin-only editor for the standard (default) reference range of every catalogue marker. */
export default function AdminRanges() {
  const [markers, setMarkers] = useState(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [resetting, setResetting] = useState(false);
  const [notice, setNotice] = useState("");

  const load = async (force = false) => setMarkers(catalogueMarkers(await loadMarkers({ force })));
  useEffect(() => {
    load(true);
  }, []);

  const groups = useMemo(() => {
    const list = (markers || []).filter((m) => (category === "all" || m.category === category) && markerMatchesSearch(m, query));
    return groupByCategory(list, groupOf);
  }, [markers, query, category]);

  const onSaved = (updated) => {
    invalidateMarkers();
    setMarkers((prev) => prev.map((m) => (m.id === updated.id ? { ...m, ...updated } : m)));
  };

  const resetAll = async () => {
    if (!window.confirm("Reset every marker's standard range to the catalogue default?")) return;
    setResetting(true);
    setNotice("");
    try {
      const { reset } = await resetAllStandardRanges();
      invalidateMarkers();
      await load(true);
      setNotice(`${reset} markers reset to their defaults.`);
    } catch (e) {
      setNotice(e.message || "Could not reset");
    } finally {
      setResetting(false);
    }
  };

  const editedCount = (markers || []).filter(rangeIsEdited).length;

  return (
    <>
      <PageHeader title="Standard Reference Ranges" subtitle="Adult (18+) defaults used for manual entry and when a report has no range">
        <button
          onClick={resetAll}
          disabled={resetting || !markers}
          className="h-9 px-3 rounded-lg border border-slate-200 text-slate-600 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40"
        >
          <RotateCcw className="w-3.5 h-3.5" /> {resetting ? "Resetting…" : "Reset all to defaults"}
        </button>
      </PageHeader>

      <div className="p-4 sm:p-6 space-y-4">
        <p className="text-xs text-slate-500">
          Changes apply to new manual entries and new report scans. Results already saved keep the limits they were saved with.
          {markers && ` ${markers.length} markers · ${editedCount} edited.`}
        </p>
        {notice && <p className="text-xs font-medium text-[#00897E]">{notice}</p>}

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 h-9 rounded-lg border border-slate-200 bg-white px-3 flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search markers or aliases" className="flex-1 text-sm focus:outline-none" />
          </label>
          {["all", ...CATALOGUE_CATEGORY_KEYS].map((key) => (
            <button
              key={key}
              onClick={() => setCategory(key)}
              className={`h-9 px-3 rounded-lg text-xs font-medium border ${category === key ? key === "all" ? "bg-navy text-primary-foreground border-navy" : "bg-accent border-primary" : "bg-white text-slate-600 border-slate-200"}`}
            >
              {key === "all" ? "All" : <span className="text-category-label">{categoryLabel(key, "en")}</span>}
            </button>
          ))}
        </div>

        {!markers ? (
          <div className="flex justify-center py-24">
            <div className="w-8 h-8 border-4 border-slate-200 border-t-[#0B172E] rounded-full animate-spin" />
          </div>
        ) : groups.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-10">No markers match.</p>
        ) : (
          groups.map((g) => (
            <Panel key={g.category} title={<span className="text-category-label">{categoryLabel(g.category, "en")}</span>}>
              {g.subcategories.map((sub) => (
                <div key={sub.key || "none"} className="mb-3 last:mb-0">
                  {sub.key && <p className="text-[11px] font-semibold uppercase tracking-wide text-category-label mb-1">{subcategoryLabel(g.category, sub.key, "en")}</p>}
                  {(sub.groups || []).map((grp) => (
                    <div key={grp.key || "none"}>
                      {grp.key && (
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-category-label mb-1 mt-2">
                          {subgroupLabel(g.category, sub.key, grp.key, "en")}
                        </p>
                      )}
                      {grp.items.map((m) => (
                        <RangeRow key={m.id} marker={m} onSaved={onSaved} />
                      ))}
                    </div>
                  ))}
                </div>
              ))}
            </Panel>
          ))
        )}
      </div>
    </>
  );
}
