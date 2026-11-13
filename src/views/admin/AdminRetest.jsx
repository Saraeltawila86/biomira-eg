import { useEffect, useMemo, useState } from "react";
import { RotateCcw, Search } from "lucide-react";
import PageHeader from "@/components/admin/PageHeader";
import Panel from "@/components/admin/Panel";
import {
  getRetestRules,
  resetAllRetestIntervals,
  resetRetestConfig,
  resetRetestInterval,
  saveRetestConfig,
  saveRetestInterval
} from "@/lib/adminClient";
import {
  CATALOGUE_CATEGORY_KEYS, catalogueMarkers, categoryLabel, groupByCategory, groupOf, markerMatchesSearch,
  subcategoryLabel, subgroupLabel
} from "@/lib/catalogue";
import { loadMarkers } from "@/lib/catalogueClient";
import { RETEST_APP_DEFAULTS, retestConfigFromRow, retestSettingsByMarker } from "@/lib/retest";

const inputClass =
  "w-24 h-9 rounded-lg border border-slate-200 px-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#00B2A4]/30";

// The general knobs, and the app-default key each one falls back to.
const GENERAL_FIELDS = [
  { key: "default_interval_weeks_needs_attention", label: "Needs attention: retest every (weeks)", min: 1 },
  { key: "default_interval_weeks_slightly_outside", label: "Slightly outside: retest every (weeks)", min: 1 },
  { key: "default_window_days", label: "Retest window length (days)", min: 1 },
  { key: "minimum_weeks", label: "Earliest retest after the last test (weeks)", min: 1 },
  { key: "grouping_gap_days", label: "Group markers whose windows start within (days)", min: 0 },
  { key: "reminder_first_day_offset_days", label: "Reminder: days before the window opens", min: 0 },
  { key: "reminder_before_last_day_offset_days", label: "Reminder: days before the window closes", min: 0 }
];
const DEFAULT_KEYS = {
  default_interval_weeks_needs_attention: "intervalWeeksNeedsAttention",
  default_interval_weeks_slightly_outside: "intervalWeeksSlightlyOutside",
  default_window_days: "windowDays",
  minimum_weeks: "minimumWeeks",
  grouping_gap_days: "groupingGapDays",
  reminder_first_day_offset_days: "reminderFirstDayOffsetDays",
  reminder_before_last_day_offset_days: "reminderBeforeLastDayOffsetDays"
};

const FIELDS = [
  { key: "intervalWeeksNeedsAttention", label: "Needs attention (weeks)", from: "interval_weeks_needs_attention", general: "intervalWeeksNeedsAttention" },
  { key: "intervalWeeksSlightlyOutside", label: "Slightly outside (weeks)", from: "interval_weeks_slightly_outside", general: "intervalWeeksSlightlyOutside" },
  { key: "windowDays", label: "Window (days)", from: "window_days", general: "windowDays" }
];

const toInput = (v) => (v == null ? "" : String(Number(v)));

// "Own interval" = this marker's timing differs from the general timing a reader sees.
const isOwnInterval = (setting, config) =>
  !!setting &&
  (Number(setting.intervalWeeksNeedsAttention) !== Number(config.intervalWeeksNeedsAttention) ||
    Number(setting.intervalWeeksSlightlyOutside) !== Number(config.intervalWeeksSlightlyOutside) ||
    Number(setting.windowDays) !== Number(config.windowDays));

// A reset can only undo a marker's own edits: the values it now differs from its stored defaults.
const differsFromDefault = (setting) => !!setting?.edited;

const fromSetting = (setting) =>
  Object.fromEntries(FIELDS.map((f) => [f.key, setting ? toInput(setting[f.key]) : ""]));

function RetestRow({ marker, setting, config, onSaved }) {
  const [form, setForm] = useState(() => fromSetting(setting));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => setForm(fromSetting(setting)), [setting]);

  const dirty = JSON.stringify(form) !== JSON.stringify(fromSetting(setting));
  const own = isOwnInterval(setting, config);
  const differs = differsFromDefault(setting);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const run = async (fn) => {
    setBusy(true);
    setError("");
    try {
      await fn();
      onSaved();
    } catch (e) {
      setError(e.message || "Could not save");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="py-3 border-b border-slate-100 last:border-0">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-[180px] flex-1">
          <p className="text-sm font-semibold text-slate-900">
            {marker.name}
            {own && (
              <span className="ms-2 text-[10px] font-medium px-1.5 py-0.5 rounded bg-amber-50 text-amber-700">
                Own interval
              </span>
            )}
          </p>
          <p className="text-[11px] text-slate-400">
            {marker.unit} · Default{" "}
            {setting
              ? `${Number(setting.defaultIntervalWeeksNeedsAttention)}/${Number(setting.defaultIntervalWeeksSlightlyOutside)} weeks · ${Number(setting.defaultWindowDays)} days`
              : `general ${Number(config.intervalWeeksNeedsAttention)}/${Number(config.intervalWeeksSlightlyOutside)} weeks · ${Number(config.windowDays)} days`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {FIELDS.map((f) => (
            <label key={f.key} className="text-[10px] text-slate-400 inline-flex flex-col gap-0.5">
              {f.label}
              <input
                aria-label={`${marker.name} ${f.label}`}
                inputMode="numeric"
                value={form[f.key]}
                onChange={set(f.key)}
                placeholder={String(config[f.general])}
                className={inputClass}
              />
            </label>
          ))}
          <div className="flex items-center gap-2 self-end">
            <button
              onClick={() => run(() => saveRetestInterval(marker.id, form))}
              disabled={!dirty || busy}
              className="h-9 px-3 rounded-lg bg-[#0B172E] text-white text-xs font-semibold disabled:opacity-40"
            >
              Save
            </button>
            <button
              onClick={() => run(() => resetRetestInterval(marker.id))}
              disabled={!differs || busy}
              title="Reset to default"
              className="h-9 px-2.5 rounded-lg border border-slate-200 text-slate-500 text-xs disabled:opacity-40 inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          </div>
        </div>
      </div>
      {error && <p className="text-xs text-rose-600 mt-1.5">{error}</p>}
    </div>
  );
}

/** Admin-only editor for the retest intervals "Plan retest" suggests from. */
export default function AdminRetest() {
  const [markers, setMarkers] = useState(null);
  const [config, setConfig] = useState(retestConfigFromRow(null));
  const [configDraft, setConfigDraft] = useState({});
  const [settings, setSettings] = useState(new Map());
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const load = async (force = false) => {
    const [all, rules] = await Promise.all([loadMarkers({ force }), getRetestRules()]);
    setMarkers(catalogueMarkers(all));
    setConfig(retestConfigFromRow(rules.config));
    setSettings(retestSettingsByMarker(rules.settings));
    setConfigDraft(
      Object.fromEntries(
        GENERAL_FIELDS.map((f) => [
          f.key,
          toInput(rules.config?.[f.key] ?? RETEST_APP_DEFAULTS[DEFAULT_KEYS[f.key]])
        ])
      )
    );
  };
  useEffect(() => {
    load(true);
  }, []);

  const groups = useMemo(() => {
    const list = (markers || []).filter((m) => (category === "all" || m.category === category) && markerMatchesSearch(m, query));
    return groupByCategory(list, groupOf);
  }, [markers, query, category]);

  const run = async (fn, message) => {
    setBusy(true);
    setNotice("");
    try {
      await fn();
      setNotice(message);
      await load(true);
    } catch (e) {
      setNotice(e.message || "Could not save");
    } finally {
      setBusy(false);
    }
  };

  const resetAll = async () => {
    if (!window.confirm("Reset every marker's retest interval to its default?")) return;
    await run(resetAllRetestIntervals, "All marker intervals reset to their defaults.");
  };

  const ownCount = useMemo(() => {
    let n = 0;
    settings.forEach((s) => {
      if (isOwnInterval(s, config)) n += 1;
    });
    return n;
  }, [settings, config]);

  return (
    <>
      <PageHeader title="Retest Timing" subtitle="Intervals the Plan retest sheet suggests from — general defaults, or a marker's own">
        <button
          onClick={resetAll}
          disabled={busy || !markers}
          className="h-9 px-3 rounded-lg border border-slate-200 text-slate-600 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset all to defaults
        </button>
      </PageHeader>

      <div className="p-4 sm:p-6 space-y-4">
        <p className="text-xs text-slate-500">
          A suggested window is the marker's latest test date plus its interval, with a retest window around it.
          Blank marker fields use the general timing below.
          {markers && ` ${markers.length} markers · ${ownCount} with their own interval.`}
        </p>
        {notice && <p className="text-xs font-medium text-[#00897E]">{notice}</p>}

        <Panel title="General timing">
          <div className="grid sm:grid-cols-2 gap-3">
            {GENERAL_FIELDS.map((f) => (
              <label key={f.key} className="text-[11px] text-slate-500 inline-flex flex-col gap-1">
                {f.label}
                <input
                  aria-label={f.label}
                  inputMode="numeric"
                  min={f.min}
                  value={configDraft[f.key] ?? ""}
                  onChange={(e) => setConfigDraft((prev) => ({ ...prev, [f.key]: e.target.value }))}
                  className="h-9 rounded-lg border border-slate-200 px-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#00B2A4]/30"
                />
              </label>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-3">
            <button
              onClick={() => run(() => saveRetestConfig(configDraft), "General timing saved.")}
              disabled={busy}
              className="h-9 px-3 rounded-lg bg-[#0B172E] text-white text-xs font-semibold disabled:opacity-40"
            >
              Save general timing
            </button>
            <button
              onClick={() => run(resetRetestConfig, "General timing reset to the app defaults.")}
              disabled={busy}
              className="h-9 px-3 rounded-lg border border-slate-200 text-slate-600 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset to default
            </button>
          </div>
        </Panel>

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
                        <RetestRow
                          key={m.id}
                          marker={m}
                          setting={settings.get(m.id)}
                          config={config}
                          onSaved={() => load(true)}
                        />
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
