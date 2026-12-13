import { useEffect, useState } from "react";
import { useSearchParams } from "@/lib/router";
import { Search } from "lucide-react";
import { api } from "@/api/client";
import AppLayout from "@/components/instahealth/AppLayout";
import TopBar from "@/components/instahealth/TopBar";
import MarkerCard from "@/components/instahealth/MarkerCard";
import { CategoryHeader, Disclosure, GroupHeader, SubcategoryHeader } from "@/components/instahealth/GroupHeaders";
import {
  CATALOGUE_CATEGORY_KEYS, OTHER_CATEGORY, catalogueCounts, catalogueMarkers, catalogueUnits, categoryLabel,
  cleanCategory, countingResultFor, familyRoles, groupByCategory, groupOf, linkResults, markerMatchesSearch,
  unitLabel, unitStatus
} from "@/lib/catalogue";
import { loadMarkers } from "@/lib/catalogueClient";
import { statusForResult } from "@/lib/referenceRange";
import { useAuth } from "@/lib/AuthContext";
import { useI18n } from "@/lib/i18n";
import { fillText } from "@/lib/i18nCatalogue";
import { existingDuplicateGroups } from "@/lib/duplicates";
import { loadAllSavedResults } from "@/lib/resultHistory";
import { useToast } from "@/components/ui/use-toast";
import DuplicateResolutionDialog from "@/components/DuplicateResolutionDialog";

const STATUS_FILTERS = ["OPTIMAL", "SLIGHTLY_OUTSIDE", "NEEDS_ATTENTION", "NOT_TESTED"];
const subKeyOf = (category, sub) => `${category}|${sub || ""}`;
const groupKeyOf = (category, sub, group) => `${category}|${sub || ""}|${group || ""}`;

// A test the catalogue doesn't have is shown as its own single-marker unit, so
// the list and the counts treat it the same way as everything else.
const unitOfMarker = (m) => ({ kind: "marker", key: m.id, marker: m, members: [m], absolute: null, percent: null });

export default function MarkerList() {
  const { t, lang } = useI18n();
  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const filter = searchParams.get("filter") || "all";
  const [markers, setMarkers] = useState([]);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(
    CATALOGUE_CATEGORY_KEYS.includes(filter) || filter === OTHER_CATEGORY ? filter : "all"
  );
  // Nothing is open when the page opens and the state is never saved: every visit
  // starts fully collapsed, and a group only opens when its member taps "Expand".
  const [openCats, setOpenCats] = useState({});
  const [openSubs, setOpenSubs] = useState({});
  const [openGroups, setOpenGroups] = useState({});
  const [duplicatePair, setDuplicatePair] = useState(null);
  const [duplicateBusy, setDuplicateBusy] = useState(false);
  const searching = query.trim() !== "";

  // Searching opens the groups that hold a match; clearing it collapses everything.
  useEffect(() => {
    if (!searching) {
      setOpenCats({});
      setOpenSubs({});
      setOpenGroups({});
    }
  }, [searching]);

  useEffect(() => {
    (async () => {
      try {
        // The catalogue is public; a guest's list simply shows every marker as untested.
        const [m, rPage] = await Promise.all([
          loadMarkers(),
          isAuthenticated ? loadAllSavedResults(user?.id) : []
        ]);
        setMarkers(m);
        setResults(rPage);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const catalogue = catalogueMarkers(markers);
  const linked = linkResults(markers, results);
  // One entry per marker as the member counts it: a family (one cell type with an
  // absolute count and a percentage) is a single row and a single marker.
  const units = [...catalogueUnits(catalogue), ...linked.customMarkers.map(unitOfMarker)];
  const historyOf = (unit) => linked.history.get(countingResultFor(unit, linked.history)?.marker?.id) || [];
  const getStatus = (unit) => unitStatus(unit, linked.history);

  const summary = catalogueCounts(units, getStatus);
  const duplicateGroups = existingDuplicateGroups(results);
  const duplicateCount = duplicateGroups.reduce((total, group) => total + group.rows.length - 1, 0);

  const resolveExistingDuplicate = async (side, draft = duplicatePair) => {
    if (!draft || duplicateBusy) return;
    const keep = side === "a" ? draft.a : draft.b;
    const remove = side === "a" ? draft.b : draft.a;
    setDuplicateBusy(true);
    try {
      await api.functions.invoke("resolveDuplicateResult", { keepId: keep.id, deleteId: remove.id });
      setResults((current) => current.filter((result) => result.id !== remove.id));
      setDuplicatePair(null);
    } catch (error) {
      toast({ title: error.message, variant: "destructive" });
    } finally {
      setDuplicateBusy(false);
    }
  };

  const keepBothExistingResults = async (draft) => {
    if (duplicateBusy) return;
    setDuplicateBusy(true);
    try {
      await Promise.all([draft.a, draft.b].map((result) => api.entities.TestResult.update(result.id, {
        test_time: result.test_time || null,
        time_of_day: result.time_of_day || "not_specified"
      })));
      setResults((current) => current.map((result) => {
        const edited = [draft.a, draft.b].find((item) => item.id === result.id);
        return edited ? { ...result, test_time: edited.test_time || null, time_of_day: edited.time_of_day || "not_specified" } : result;
      }));
      setDuplicatePair(null);
      toast({ title: t("duplicate.resolved") });
    } catch (error) {
      toast({ title: error.message, variant: "destructive" });
    } finally {
      setDuplicateBusy(false);
    }
  };

  // "3 of 8 tested" per group, over everything the page can show (catalogue units
  // plus the member's uncategorized tests), so it holds whatever filter is on.
  const catCounts = new Map();
  const subCounts = new Map();
  const groupCounts = new Map();
  for (const unit of units) {
    const g = groupOf(unit.marker);
    const cat = cleanCategory(g.category);
    const sub = cat === OTHER_CATEGORY ? null : g.subcategory || null;
    const group = sub ? g.group || null : null;
    const tested = getStatus(unit) !== "NOT_TESTED";
    for (const [map, key] of [[catCounts, cat], [subCounts, subKeyOf(cat, sub)], [groupCounts, groupKeyOf(cat, sub, group)]]) {
      const entry = map.get(key) || { tested: 0, total: 0 };
      entry.total += 1;
      if (tested) entry.tested += 1;
      map.set(key, entry);
    }
  }
  const countNote = (map, key) => {
    const entry = map.get(key);
    return entry ? fillText(t("catalogue.testedOfGroup"), { n: entry.tested, total: entry.total }) : "";
  };

  // Catalogue units plus the member's uncategorized tests (shown, never counted).
  let list = units;
  let title = t("dash.allMarkers");
  if (filter === "tested") {
    list = list.filter(u => getStatus(u) !== "NOT_TESTED");
    title = t("dash.testedMarkers");
  } else if (STATUS_FILTERS.includes(filter)) {
    list = list.filter(u => getStatus(u) === filter);
    title = t(`status.${filter}`);
  }
  const statusFiltered = list;
  if (category !== "all") list = list.filter(u => u.marker.category === category);
  // Searching matches either form of a family ("Neutrophils" finds both rows).
  list = list.filter(u => u.members.some(m => markerMatchesSearch(m, query)));
  const groups = groupByCategory(list, (u) => groupOf(u.marker));

  const hasOther = statusFiltered.some(u => u.marker.category === OTHER_CATEGORY);
  const chips = ["all", ...CATALOGUE_CATEGORY_KEYS, ...(hasOther ? [OTHER_CATEGORY] : [])];

  const catOpen = (key) => (searching ? openCats[key] !== false : openCats[key] === true);
  const subOpen = (key) => (searching ? openSubs[key] !== false : openSubs[key] === true);
  const groupOpen = (key) => (searching ? openGroups[key] !== false : openGroups[key] === true);

  // Collapsing a category forgets its sub-categories and groups, so reopening
  // shows them closed.
  const toggleCategory = (key, open) => {
    setOpenCats(prev => ({ ...prev, [key]: !open }));
    if (open) {
      setOpenSubs(prev => {
        const next = { ...prev };
        for (const k of Object.keys(next)) if (k.startsWith(`${key}|`)) delete next[k];
        return next;
      });
      setOpenGroups(prev => {
        const next = { ...prev };
        for (const k of Object.keys(next)) if (k.startsWith(`${key}|`)) delete next[k];
        return next;
      });
    }
  };

  const allOpen = groups.length > 0 && groups.every(g =>
    catOpen(g.category) && g.subcategories.every(s =>
      (!s.key || subOpen(subKeyOf(g.category, s.key))) &&
      s.groups.every(gr => !gr.key || groupOpen(groupKeyOf(g.category, s.key, gr.key)))
    )
  );
  const setAllOpen = (value) => {
    const cats = {};
    const subs = {};
    const grps = {};
    for (const g of groups) {
      cats[g.category] = value;
      for (const s of g.subcategories) {
        if (s.key) subs[subKeyOf(g.category, s.key)] = value;
        for (const gr of s.groups) if (gr.key) grps[groupKeyOf(g.category, s.key, gr.key)] = value;
      }
    }
    setOpenCats(cats);
    setOpenSubs(subs);
    setOpenGroups(grps);
  };

  // A family is one row showing both forms; anything else is a plain marker row.
  const renderUnit = (unit) => {
    const counting = countingResultFor(unit, linked.history);
    if (unit.kind === "family") {
      const roles = familyRoles(unit, linked.history);
      return (
        <MarkerCard
          key={unit.key}
          marker={unit.marker}
          status={getStatus(unit)}
          history={historyOf(unit)}
          neutral
          family={{
            label: unitLabel(unit, lang),
            members: unit.members.map(m => {
              const r = linked.latest.get(m.id) || null;
              return {
                marker: m,
                result: r,
                status: r ? statusForResult(r, m) : "NOT_TESTED",
                form: m.marker_form,
                role: roles.get(m.id) || (m.marker_form === "absolute" ? "counting" : "supporting")
              };
            })
          }}
        />
      );
    }
    return (
      <MarkerCard
        key={unit.key}
        marker={unit.marker}
        latestResult={counting?.result || null}
        history={historyOf(unit)}
        status={getStatus(unit)}
        neutral
      />
    );
  };

  return (
    <AppLayout>
      <TopBar showBack right={null} />
      <div className="px-4 pt-4 pb-6">
        <h1 className="text-xl font-bold text-slate-900">{title}</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          {fillText(t("catalogue.testedOf"), { tested: summary.overall.tested, total: summary.overall.total })}
        </p>

        {duplicateCount > 0 && (
          <button
            type="button"
            onClick={() => setDuplicatePair(duplicateGroups[0].pairs[0])}
            className="mt-3 min-h-11 w-full rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-start text-xs font-semibold text-amber-800"
          >
            {fillText(t("duplicate.banner"), { n: duplicateCount })}
          </button>
        )}
        <DuplicateResolutionDialog
          pair={duplicatePair}
          markerName={lang === "ar" ? markers.find((marker) => marker.id === duplicatePair?.a?.marker_id)?.name_ar || duplicatePair?.a?.marker_name : duplicatePair?.a?.marker_name}
          busy={duplicateBusy}
          onKeep={resolveExistingDuplicate}
          onKeepBoth={keepBothExistingResults}
          onCancel={() => setDuplicatePair(null)}
        />

        <label className="mt-4 flex items-center gap-2 rounded-xl bg-white border border-slate-200 px-3 py-2.5">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("catalogue.search")}
            className="flex-1 min-w-0 text-sm bg-transparent focus:outline-none"
          />
        </label>

        <div className="flex gap-2 mt-3 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
          {chips.map(key => (
            <button
              key={key}
              onClick={() => setCategory(key)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border transition ${
                category === key ? key === "all" ? "bg-primary text-primary-foreground border-primary" : "bg-accent border-primary" : "bg-white text-slate-500 border-slate-200"
              }`}
            >
              {key === "all" ? t("catalogue.all") : <span className="text-category-label">{categoryLabel(key, lang)}</span>}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <div className="w-8 h-8 border-4 border-slate-200 border-t-blue-600 rounded-full animate-spin" />
          </div>
        ) : groups.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-10">{query ? t("catalogue.noMatch") : t("history.noResults")}</p>
        ) : (
          <>
            <div className="flex justify-end mt-3">
              <button onClick={() => setAllOpen(!allOpen)} className="text-xs font-medium text-primary py-1.5">
                {allOpen ? t("catalogue.collapseAll") : t("catalogue.expandAll")}
              </button>
            </div>
            <div className="space-y-3 mt-2">
              {groups.map(g => {
                const open = catOpen(g.category);
                return (
                  <section key={g.category} className="bg-white/60 rounded-2xl p-2.5">
                    <CategoryHeader
                      category={g.category}
                      labelClassName={g.category === "Core" ? "text-annotated-label" : undefined}
                      note={countNote(catCounts, g.category)}
                      open={open}
                      onToggle={() => toggleCategory(g.category, open)}
                      neutral
                      className="px-1 py-1 -mx-1"
                    />
                    <Disclosure open={open} className="mt-1">
                      <div className="space-y-2.5">
                        {g.subcategories.map(sub => {
                          const key = subKeyOf(g.category, sub.key);
                          // A category without sub-categories (Lipids, Other) shows its
                          // markers straight under the category heading.
                          const hasSub = Boolean(sub.key);
                          const sOpen = hasSub ? subOpen(key) : true;
                          return (
                            <div key={key} className="space-y-1.5">
                              {hasSub && (
                                <SubcategoryHeader
                                  category={g.category}
                                  subcategory={sub.key}
                                  labelClassName={g.category === "Core" && sub.key === "Blood Count (CBC)" ? "text-annotated-label" : undefined}
                                  note={countNote(subCounts, key)}
                                  open={sOpen}
                                  onToggle={() => setOpenSubs(prev => ({ ...prev, [key]: !sOpen }))}
                                  neutral
                                  className="px-1 -mx-1"
                                />
                              )}
                              <Disclosure open={sOpen}>
                                <div className="space-y-2 pt-0.5">
                                  {sub.groups.map(gr => {
                                    const gKey = groupKeyOf(g.category, sub.key, gr.key);
                                    const hasGroup = Boolean(gr.key);
                                    const gOpen = hasGroup ? groupOpen(gKey) : true;
                                    return (
                                      <div key={gKey} className="space-y-1.5">
                                        {hasGroup && (
                                          <GroupHeader
                                            category={g.category}
                                            subcategory={sub.key}
                                            group={gr.key}
                                            note={countNote(groupCounts, gKey)}
                                            open={gOpen}
                                            onToggle={() => setOpenGroups(prev => ({ ...prev, [gKey]: !gOpen }))}
                                            className="px-1 -mx-1"
                                          />
                                        )}
                                        <Disclosure open={gOpen}>
                                          <div className="space-y-2 pt-0.5">
                                            {gr.items.map(renderUnit)}
                                          </div>
                                        </Disclosure>
                                      </div>
                                    );
                                  })}
                                </div>
                              </Disclosure>
                            </div>
                          );
                        })}
                      </div>
                    </Disclosure>
                  </section>
                );
              })}
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}
