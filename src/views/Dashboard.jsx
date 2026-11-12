import { Fragment, useEffect, useState } from "react";
import { useNavigate } from "@/lib/router";
import { Bell, Calendar, ChevronDown, FileText, MoreVertical } from "lucide-react";
import { api } from "@/api/client";
import AppLayout from "@/components/instahealth/AppLayout";
import TopBar from "@/components/instahealth/TopBar";
import UserAvatar from "@/components/instahealth/UserAvatar";
import HealthScoreCard from "@/components/instahealth/dashboard/HealthScoreCard";
import StatTile from "@/components/instahealth/dashboard/StatTile";
import CategoryCard from "@/components/instahealth/dashboard/CategoryCard";
import PriorityFocus from "@/components/instahealth/dashboard/PriorityFocus";
import RecentChanges from "@/components/instahealth/dashboard/RecentChanges";
import TestingCoverage from "@/components/instahealth/dashboard/TestingCoverage";
import NextAction from "@/components/instahealth/dashboard/NextAction";
import ReportCounter from "@/components/instahealth/dashboard/ReportCounter";
import StatusLegend from "@/components/instahealth/StatusLegend";
import DoctorReport from "@/components/instahealth/DoctorReport";
import GuestBanner from "@/components/instahealth/GuestBanner";
import ContactStrip from "@/components/instahealth/ContactStrip";
import { CATALOGUE_CATEGORY_KEYS, catalogueCounts, catalogueMarkers, catalogueUnits, countingResultFor, linkResults, unitStatus } from "@/lib/catalogue";
import { loadMarkers } from "@/lib/catalogueClient";
import { statusForResult } from "@/lib/referenceRange";
import { useAuth } from "@/lib/AuthContext";
import { useI18n } from "@/lib/i18n";
import { useAppConfig } from "@/lib/AppConfigContext";
import PlanRetestSheet from "@/components/instahealth/PlanRetestSheet";
import { dateOf, retestChipState, retestConfigFromRow, suggestRetestWindow } from "@/lib/retest";
import { invalidateRetestRules, loadRetestPackages, loadRetestRules, markOverduePackages, scheduledPackages } from "@/lib/retestClient";

const STATUS_ORDER = { OPTIMAL: 0, SLIGHTLY_OUTSIDE: 1, NEEDS_ATTENTION: 2, NOT_TESTED: 3 };

export default function Dashboard() {
  const navigate = useNavigate();
  const { t, lang, formatDate } = useI18n();
  const { config } = useAppConfig();
  const [markers, setMarkers] = useState([]);
  const [results, setResults] = useState([]);
  const [reminders, setReminders] = useState([]);
  const { user, isAuthenticated } = useAuth();
  const [loading, setLoading] = useState(true);
  const [showReport, setShowReport] = useState(false);
  // Retest timing rules, and the member's planned packages.
  const [retestRules, setRetestRules] = useState(() => ({ config: retestConfigFromRow(null), settings: new Map() }));
  const [retestEvents, setRetestEvents] = useState([]);
  const [retestItems, setRetestItems] = useState([]);
  const [retestSheetOpen, setRetestSheetOpen] = useState(false);

  // Marker reference data is public, so a guest still sees the full catalog.
  // Results and reminders belong to an account and are only queried once signed in.
  const loadData = async () => {
    try {
      const [m, r, rem, rules] = await Promise.all([
        loadMarkers(),
        isAuthenticated ? api.entities.TestResult.filter({ created_by_id: user?.id }, { sort: "-test_date", limit: 1000 }) : { items: [] },
        isAuthenticated ? api.entities.TestReminder.list("-test_date", 100) : [],
        loadRetestRules()
      ]);
      setMarkers(m);
      setResults(r.items || []);
      setReminders(rem);
      setRetestRules(rules);
      if (isAuthenticated) {
        const packages = await loadRetestPackages();
        setRetestEvents(packages.events);
        setRetestItems(packages.items);
        // A window that has passed reads as Overdue in the Calendar and here.
        markOverduePackages(packages.events, dateOf(new Date())).catch(() => null);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  // Re-fetch whenever the Dashboard becomes visible again (e.g. returning from
  // History/MarkerDetail after a delete) so Recent Changes never shows stale data.
  useEffect(() => {
    const onVisible = () => { if (!document.hidden) loadData(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, []);

  // Live updates while the Dashboard stays mounted (event shape: { id, type, data }).
  useEffect(() => {
    if (!isAuthenticated) return;
    const unsubscribe = api.entities.TestResult.subscribe((event) => {
      const id = event.id || event.data?.id;
      if (!id) return;
      setResults(prev => {
        if (event.type === "delete") return prev.filter(r => r.id !== id);
        if (event.type === "create") return [event.data, ...prev.filter(r => r.id !== id)];
        if (event.type === "update") return prev.map(r => r.id === id ? { ...r, ...event.data } : r);
        return prev;
      });
    });
    return unsubscribe;
  }, [isAuthenticated]);

  // Results are linked to the catalogue by marker id, else by name / alias
  // (@/lib/catalogue). Every card below — counts, categories, priority, recent
  // changes — reads from this one linking so they always agree. Totals come from
  // the catalogue, never from the results.
  const catalogue = catalogueMarkers(markers);
  const linked = linkResults(markers, results);
  const latestByMarkerId = Object.fromEntries(linked.latest);
  const historyByMarkerId = Object.fromEntries(linked.history);
  const shownMarkers = [...catalogue, ...linked.customMarkers];
  const markerById = Object.fromEntries(shownMarkers.map(m => [m.id, m]));
  const markerForResult = (r) => markerById[linked.markerIdOf(r)];

  // Recalculated with the shared status rule so the counts always match the rest of the app.
  const getStatus = (m) => {
    const latest = latestByMarkerId[m.id];
    return latest ? statusForResult(latest, m) : "NOT_TESTED";
  };

  // One entry per marker as the member counts it: a cell type with an absolute
  // count and a percentage is a single marker, counted by its absolute count.
  const units = catalogueUnits(catalogue);
  const unitStatusOf = (unit) => unitStatus(unit, linked.history);

  const summary = catalogueCounts(units, unitStatusOf);
  const counts = {
    OPTIMAL: summary.overall.OPTIMAL,
    SLIGHTLY_OUTSIDE: summary.overall.SLIGHTLY_OUTSIDE,
    NEEDS_ATTENTION: summary.overall.NEEDS_ATTENTION,
    NOT_TESTED: summary.overall.NOT_TESTED
  };
  const total = summary.overall.total;
  const testedCount = summary.overall.tested;
  const testedPct = total ? Math.round((testedCount / total) * 100) : 0;
  const optimalPct = total ? Math.round((counts.OPTIMAL / total) * 100) : 0;
  const attentionPct = total ? Math.round((counts.NEEDS_ATTENTION / total) * 100) : 0;
  const slightlyPct = total ? Math.round((counts.SLIGHTLY_OUTSIDE / total) * 100) : 0;

  // Tests this year
  const yearStart = new Date(new Date().getFullYear(), 0, 1);
  const testsThisYear = results.filter(r => new Date(r.test_date) >= yearStart).length;

  // Uploaded reports = distinct lab-report files this user has uploaded.
  const uploadedReportCount = new Set(results.filter(r => r.attachment_url).map(r => r.attachment_url)).size;
  const upcomingReminders = reminders.filter(r => r.status === "UPCOMING" || r.status === "DUE").length;
  const dueCount = reminders.filter(r => r.status === "DUE" || r.status === "OVERDUE").length;
  const upcomingCount = reminders.filter(r => r.status === "UPCOMING").length;

  // Category breakdown: markers tested out of the category's catalogue total.
  const categoryData = CATALOGUE_CATEGORY_KEYS.map(cat => {
    const c = summary.byCategory[cat];
    const catMarkers = units
      .filter(u => u.marker.category === cat)
      .map(u => ({ ...u.marker, status: unitStatusOf(u) }));
    return {
      name: cat,
      markers: catMarkers,
      tested: c.tested,
      total: c.total,
      outOfRange: c.outOfRange,
      pct: c.total ? Math.round((c.tested / c.total) * 100) : 0
    };
  });

  // Priority focus: markers needing attention or slightly outside (one entry per
  // marker family, showing the result it is counted by). Every one of them gets a
  // suggested retest window from the timing table — the AI is never asked.
  const priorityAll = units
    .map(u => ({ marker: u.marker, result: countingResultFor(u, linked.history)?.result || null, status: unitStatusOf(u) }))
    .filter(({ status }) => status === "NEEDS_ATTENTION" || status === "SLIGHTLY_OUTSIDE")
    .sort((a, b) => (STATUS_ORDER[a.status] ?? 3) - (STATUS_ORDER[b.status] ?? 3))
    .map(p => ({
      ...p,
      suggestion: suggestRetestWindow({
        marker: p.marker,
        status: p.status,
        latestDate: dateOf(p.result?.test_date),
        config: retestRules.config,
        settings: retestRules.settings
      })
    }));
  const priorityMarkers = priorityAll.slice(0, 3);
  const scheduled = scheduledPackages(retestEvents, retestItems);
  const chipFor = (marker) => {
    const plan = scheduled.get(marker.id);
    if (!plan) return null;
    return { ...plan, state: retestChipState({ start: plan.start, end: plan.end }) };
  };

  // Recent changes with trend
  // ---------------------------------------------------------------------------
  // TREND LOGIC (stable / improved / worsened) — used by the "Recent Changes" cards.
  //
  // 1. Eligibility: a result is only considered if it is linked to a real marker
  //    by its stable marker_id. Results with no marker_id are ignored for trend
  //    purposes (no history, no sparkline, no trend label).
  //
  // 2. History per marker: all of the signed-in user's results sharing the same
  //    marker_id are collected into historyByMarkerId and sorted chronologically
  //    by test_date (oldest first).
  //
  // 3. Previous result: for the current (latest) result, we find its position in
  //    that chronological list. The "previous" result is the one immediately
  //    before it (idx - 1). If the current result is the earliest (idx 0) or not
  //    found, there is no previous result.
  //
  // 4. Status ranking (lower is better):
  //      STATUS_ORDER = { OPTIMAL: 0, SLIGHTLY_OUTSIDE: 1, NEEDS_ATTENTION: 2, NOT_TESTED: 3 }
  //    A lower number means a healthier status category.
  //
  // 5. Decision:
  //      - No previous result .............................. "Stable"
  //      - current status rank  <  previous status rank ... "Improved" (moved to a better category)
  //      - current status rank  >  previous status rank ... "Worsened" (moved to a worse category)
  //      - current status rank == previous status rank ..... "Stable"  (same category as before)
  //
  //    Note: the comparison is purely by STATUS CATEGORY, not by the numeric
  //    value of the marker. A value that changed within the same category
  //    (e.g. both results OPTIMAL) is "Stable", even if the number moved.
  // ---------------------------------------------------------------------------
  // One card per marker: latest result per marker_id, most recent first
  const recentByMarker = {};
  for (const r of results) {
    const m = markerForResult(r);
    if (!m) continue;
    if (!recentByMarker[m.id] || new Date(r.test_date) > new Date(recentByMarker[m.id].test_date)) {
      recentByMarker[m.id] = r;
    }
  }
  const recentResults = Object.values(recentByMarker)
    .sort((a, b) => new Date(b.test_date) - new Date(a.test_date))
    .slice(0, 6)
    .map(r => {
      const marker = markerForResult(r);
      const hist = historyByMarkerId[marker.id] || [];
      const idx = hist.findIndex(h => h.id === r.id);
      const prev = idx > 0 ? hist[idx - 1] : null;
      let trend = t("history.stable");
      if (prev) {
        if (STATUS_ORDER[r.status] < STATUS_ORDER[prev.status]) trend = t("dash.improved");
        else if (STATUS_ORDER[r.status] > STATUS_ORDER[prev.status]) trend = t("dash.worsened");
      }
      return { marker, result: r, sparkValues: hist.map(h => h.value), trend };
    });

  // Greeting
  const hour = new Date().getHours();
  const greetingKey = hour < 12 ? "dash.greetingMorning" : hour < 17 ? "dash.greetingAfternoon" : hour < 21 ? "dash.greetingEvening" : "dash.greetingNight";
  const userName = user?.full_name?.split(" ")[0] || "";

  // Section order/visibility is published by the Admin Portal (config.sections).
  const visibleSections = (config.sections || []).filter(section => section.visible !== false);

  const sectionBlocks = {
    report_counter: () => (
      <ReportCounter count={uploadedReportCount} onClick={() => navigate("/reports")} />
    ),
    health_score: () => (
      <HealthScoreCard
        counts={counts}
        total={total}
        onStatusClick={(status) => navigate(`/markers?filter=${status}`)}
      />
    ),
    status_legend: () => <StatusLegend />,
    stat_tiles: () => (
      <div className="grid grid-cols-2 gap-2.5">
        <StatTile
          label={t("dash.totalTested")}
          value={`${testedCount}/${total}`}
          sublabel={`${testedPct}%`}
          progress={testedPct}
          accent="#6366F1"
          onClick={() => navigate("/markers?filter=tested")}
        />
        <StatTile
          label={t("dash.optimalPct")}
          value={`${counts.OPTIMAL}/${total}`}
          sublabel={`${optimalPct}%`}
          progress={optimalPct}
          accent="#059669"
          onClick={() => navigate("/markers?filter=OPTIMAL")}
        />
        <StatTile
          label={t("dash.slightlyOut")}
          value={`${counts.SLIGHTLY_OUTSIDE}/${total}`}
          sublabel={`${slightlyPct}%`}
          progress={slightlyPct}
          accent="#EAB308"
          onClick={() => navigate("/markers?filter=SLIGHTLY_OUTSIDE")}
        />
        <StatTile
          label={t("dash.needAttention")}
          value={`${counts.NEEDS_ATTENTION}/${total}`}
          sublabel={`${attentionPct}%`}
          progress={attentionPct}
          accent="#EF4444"
          onClick={() => navigate("/markers?filter=NEEDS_ATTENTION")}
        />
      </div>
    ),
    categories: () => (
      <div>
        <h2 className="text-sm font-semibold text-slate-900 mb-2 px-1">{t("dash.byCategory")}</h2>
        <div className="grid grid-cols-3 gap-2">
          {categoryData.map(cat => (
            <CategoryCard
              key={cat.name}
              category={cat.name}
              markers={cat.markers}
              tested={cat.tested}
              total={cat.total}
              outOfRange={cat.outOfRange}
              onClick={() => navigate(`/markers?filter=${cat.name}`)}
            />
          ))}
        </div>
      </div>
    ),
    priority_focus: () => (priorityMarkers.length > 0 ? (
      <PriorityFocus
        markers={priorityMarkers}
        onPlanRetest={() => setRetestSheetOpen(true)}
        chipFor={chipFor}
      />
    ) : null),
    recent_changes: () => (recentResults.length > 0 ? <RecentChanges items={recentResults} /> : null),
    coverage: () => (
      <div className="flex gap-2.5">
        <TestingCoverage categories={categoryData} />
        <NextAction upcomingCount={upcomingCount} missedCount={dueCount} />
      </div>
    ),
    doctor_report: () => (
      // A report only means something once the visitor has their own results.
      !isAuthenticated ? null :
      <div className="bg-white rounded-2xl overflow-hidden">
        <button
          onClick={() => setShowReport(!showReport)}
          className="w-full flex items-center justify-between p-4"
        >
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-primary" />
            <span className="font-semibold text-slate-900 text-sm">{t("dash.doctorReport")}</span>
          </div>
          <ChevronDown className={`w-4 h-4 text-slate-400 transition ${showReport ? "rotate-180" : ""}`} />
        </button>
        {showReport && (
          <div className="px-4 pb-4">
            <DoctorReport markers={markers} results={results} />
          </div>
        )}
      </div>
    )
  };

  // Sections an admin added in the portal render as a plain titled text card.
  const isAr = lang === "ar";
  const renderSection = (section) => {
    if (section.custom) {
      const title = (isAr ? section.label_ar || section.label : section.label) || "";
      const body = (isAr ? section.body_ar || section.body : section.body) || "";
      return (
        <div className="bg-white rounded-2xl p-4 shadow-sm">
          {title && <h2 className="text-sm font-semibold text-slate-900 mb-1.5">{title}</h2>}
          {body && (
            <p dir="auto" className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
              {body}
            </p>
          )}
        </div>
      );
    }
    return sectionBlocks[section.key] ? sectionBlocks[section.key]() : null;
  };

  return (
    <AppLayout>
      <TopBar right={
        <div className="flex items-center gap-3">
          <button onClick={() => navigate("/calendar")} className="relative">
            <Calendar className="w-5 h-5 text-slate-600" />
          </button>
          <button onClick={() => navigate("/calendar")} className="relative">
            <Bell className="w-5 h-5 text-slate-600" />
            {dueCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 bg-rose-500 rounded-full flex items-center justify-center text-white text-[10px] font-bold">
                {dueCount}
              </span>
            )}
          </button>
          <button onClick={() => navigate("/settings")} className="p-1 text-slate-600">
            <MoreVertical className="w-5 h-5" />
          </button>
          <UserAvatar onClick={() => navigate("/settings")} />
        </div>
      } />

      <div className="px-4 pt-4 pb-6 space-y-4">
        {/* Greeting */}
        <div>
          <p className="text-xs text-slate-400">{formatDate(new Date(), { month: "short", day: "numeric", year: "numeric" })}</p>
          <h1 className="text-xl font-bold text-slate-900 mt-0.5">
            {t(greetingKey)}{userName ? `, ${userName}` : ""}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">{t("dash.greetingSub")}</p>
        </div>

        <GuestBanner />

        {loading ? (
          <div className="flex justify-center py-20">
            <div className="w-8 h-8 border-4 border-slate-200 border-t-blue-600 rounded-full animate-spin" />
          </div>
        ) : (
          visibleSections.map((section) => (
            <Fragment key={section.key}>{renderSection(section)}</Fragment>
          ))
        )}

        <ContactStrip />
      </div>

      <PlanRetestSheet
        open={retestSheetOpen}
        onClose={() => setRetestSheetOpen(false)}
        items={priorityAll}
        config={retestRules.config}
        scheduled={scheduled}
        onCreated={() => { invalidateRetestRules(); loadData(); }}
      />
    </AppLayout>
  );
}