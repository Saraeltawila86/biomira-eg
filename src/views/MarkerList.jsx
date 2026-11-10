import { useEffect, useState } from "react";
import { useSearchParams } from "@/lib/router";
import { api } from "@/api/client";
import AppLayout from "@/components/instahealth/AppLayout";
import TopBar from "@/components/instahealth/TopBar";
import MarkerCard from "@/components/instahealth/MarkerCard";
import { useAuth } from "@/lib/AuthContext";
import { useI18n } from "@/lib/i18n";

const STATUS_FILTERS = ["OPTIMAL", "SLIGHTLY_OUTSIDE", "NEEDS_ATTENTION", "NOT_TESTED"];
const CATEGORY_FILTERS = ["Core", "Lipids", "Nutrients"];

export default function MarkerList() {
  const { t } = useI18n();
  const { user, isAuthenticated } = useAuth();
  const [searchParams] = useSearchParams();
  const filter = searchParams.get("filter") || "all";
  const [markers, setMarkers] = useState([]);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        // The catalog is public; a guest's list simply shows every marker as untested.
        const [m, rPage] = await Promise.all([
          api.entities.Marker.list("display_order", 50),
          isAuthenticated
            ? api.entities.TestResult.filter({ created_by_id: user?.id }, { sort: "-test_date", limit: 200 })
            : { items: [] }
        ]);
        setMarkers(m);
        setResults(rPage.items || []);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // Link each result to a marker by stable id, falling back to marker name
  // (same linking as Dashboard/History). Scope to the signed-in user's results
  // only, so another user's — or already-deleted — results can't keep a marker
  // appearing as "tested" or feed a single-point sparkline.
  const markerByName = {};
  for (const m of markers) markerByName[m.name] = m;
  const markerForResult = (r) => markers.find(m => m.id === r.marker_id) || markerByName[r.marker_name];

  const latestByMarker = {};
  const historyByMarker = {};
  for (const r of results) {
    const m = markerForResult(r);
    if (!m) continue;
    if (!historyByMarker[m.id]) historyByMarker[m.id] = [];
    historyByMarker[m.id].push(r);
    if (!latestByMarker[m.id] || new Date(r.test_date) > new Date(latestByMarker[m.id].test_date)) {
      latestByMarker[m.id] = r;
    }
  }
  for (const key in historyByMarker) {
    historyByMarker[key].sort((a, b) => new Date(a.test_date) - new Date(b.test_date));
  }

  const getStatus = (m) => latestByMarker[m.id]?.status || "NOT_TESTED";

  let filtered = markers;
  let title = t("dash.allMarkers");

  if (filter === "tested") {
    filtered = markers.filter(m => getStatus(m) !== "NOT_TESTED");
    title = t("dash.testedMarkers");
  } else if (STATUS_FILTERS.includes(filter)) {
    filtered = markers.filter(m => getStatus(m) === filter);
    title = t(`status.${filter}`);
  } else if (CATEGORY_FILTERS.includes(filter)) {
    filtered = markers.filter(m => m.category === filter);
    title = t(`cat.${filter}`);
  }

  return (
    <AppLayout>
      <TopBar showBack right={null} />
      <div className="px-4 pt-4 pb-6">
        <h1 className="text-xl font-bold text-slate-900">{title}</h1>
        <p className="text-sm text-slate-500 mt-0.5 mb-4">{filtered.length} {t("dash.markersShort")}</p>
        {loading ? (
          <div className="flex justify-center py-20">
            <div className="w-8 h-8 border-4 border-slate-200 border-t-blue-600 rounded-full animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-8">{t("history.noResults")}</p>
        ) : (
          <div className="space-y-2.5">
            {filtered.map(m => (
              <MarkerCard key={m.id} marker={m} latestResult={latestByMarker[m.id]} history={historyByMarker[m.id]} />
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}