import { useEffect, useState } from "react";
import { useSearchParams } from "@/lib/router";
import { Search } from "lucide-react";
import { api } from "@/api/client";
import AppLayout from "@/components/instahealth/AppLayout";
import TopBar from "@/components/instahealth/TopBar";
import MarkerCard from "@/components/instahealth/MarkerCard";
import { CategoryHeader, SubcategoryHeader } from "@/components/instahealth/GroupHeaders";
import {
  CATALOGUE_CATEGORY_KEYS, OTHER_CATEGORY, catalogueCounts, catalogueMarkers, categoryLabel, groupByCategory, groupOf,
  linkResults, markerMatchesSearch
} from "@/lib/catalogue";
import { loadMarkers } from "@/lib/catalogueClient";
import { statusForResult } from "@/lib/referenceRange";
import { useAuth } from "@/lib/AuthContext";
import { useI18n } from "@/lib/i18n";
import { fillText } from "@/lib/i18nCatalogue";

const STATUS_FILTERS = ["OPTIMAL", "SLIGHTLY_OUTSIDE", "NEEDS_ATTENTION", "NOT_TESTED"];

export default function MarkerList() {
  const { t, lang } = useI18n();
  const { user, isAuthenticated } = useAuth();
  const [searchParams] = useSearchParams();
  const filter = searchParams.get("filter") || "all";
  const [markers, setMarkers] = useState([]);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(
    CATALOGUE_CATEGORY_KEYS.includes(filter) || filter === OTHER_CATEGORY ? filter : "all"
  );
  const [collapsed, setCollapsed] = useState({});

  useEffect(() => {
    (async () => {
      try {
        // The catalogue is public; a guest's list simply shows every marker as untested.
        const [m, rPage] = await Promise.all([
          loadMarkers(),
          isAuthenticated
            ? api.entities.TestResult.filter({ created_by_id: user?.id }, { sort: "-test_date", limit: 1000 })
            : { items: [] }
        ]);
        setMarkers(m);
        setResults(rPage.items || []);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const catalogue = catalogueMarkers(markers);
  const linked = linkResults(markers, results);
  const latestOf = (m) => linked.latest.get(m.id);
  const historyOf = (m) => linked.history.get(m.id) || [];
  const getStatus = (m) => (latestOf(m) ? statusForResult(latestOf(m), m) : "NOT_TESTED");
  const summary = catalogueCounts(catalogue, getStatus);

  // Catalogue markers plus the member's uncategorized tests (shown, never counted).
  let list = [...catalogue, ...linked.customMarkers];
  let title = t("dash.allMarkers");
  if (filter === "tested") {
    list = list.filter(m => getStatus(m) !== "NOT_TESTED");
    title = t("dash.testedMarkers");
  } else if (STATUS_FILTERS.includes(filter)) {
    list = list.filter(m => getStatus(m) === filter);
    title = t(`status.${filter}`);
  }
  const statusFiltered = list;
  if (category !== "all") list = list.filter(m => m.category === category);
  list = list.filter(m => markerMatchesSearch(m, query));
  const groups = groupByCategory(list, groupOf);

  const hasOther = statusFiltered.some(m => m.category === OTHER_CATEGORY);
  const chips = ["all", ...CATALOGUE_CATEGORY_KEYS, ...(hasOther ? [OTHER_CATEGORY] : [])];
  const allOpen = groups.every(g => !collapsed[g.category]);
  const toggleAll = () => setCollapsed(allOpen ? Object.fromEntries(groups.map(g => [g.category, true])) : {});

  return (
    <AppLayout>
      <TopBar showBack right={null} />
      <div className="px-4 pt-4 pb-6">
        <h1 className="text-xl font-bold text-slate-900">{title}</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          {fillText(t("catalogue.testedOf"), { tested: summary.overall.tested, total: summary.overall.total })}
        </p>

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
                category === key ? "bg-primary text-white border-primary" : "bg-white text-slate-500 border-slate-200"
              }`}
            >
              {key === "all" ? t("catalogue.all") : categoryLabel(key, lang)}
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
              <button onClick={toggleAll} className="text-xs font-medium text-primary">
                {allOpen ? t("catalogue.collapseAll") : t("catalogue.expandAll")}
              </button>
            </div>
            <div className="space-y-3 mt-2">
              {groups.map(g => {
                const c = summary.byCategory[g.category];
                const open = !collapsed[g.category];
                const shown = g.subcategories.reduce((n, s) => n + s.items.length, 0);
                return (
                  <section key={g.category} className="bg-white/60 rounded-2xl p-2.5">
                    <CategoryHeader
                      category={g.category}
                      note={c ? fillText(t("catalogue.ofTotal"), { n: c.tested, total: c.total }) : fillText(t("catalogue.markersCount"), { n: shown })}
                      open={open}
                      onToggle={() => setCollapsed(prev => ({ ...prev, [g.category]: open }))}
                      className="px-1 py-1"
                    />
                    {open && (
                      <div className="space-y-3 mt-2">
                        {g.subcategories.map(sub => (
                          <div key={sub.key || "none"} className="space-y-2">
                            <SubcategoryHeader category={g.category} subcategory={sub.key} note={sub.items.length} />
                            {sub.items.map(m => (
                              <MarkerCard key={m.id} marker={m} latestResult={latestOf(m)} history={historyOf(m)} status={getStatus(m)} />
                            ))}
                          </div>
                        ))}
                      </div>
                    )}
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
