import { useEffect, useState } from "react";
import { useNavigate } from "@/lib/router";
import {
  Sparkles,
  Loader2,
  RefreshCw,
  UploadCloud,
  AlertCircle,
  BookOpen,
  Link2,
  HeartPulse,
  HelpCircle,
  CalendarClock,
  ShieldAlert,
  History,
  Activity,
  Eye
} from "lucide-react";
import { loadMarkers } from "@/lib/catalogueClient";
import {
  getCollectiveInsight,
  generateCollectiveInsights,
  computeCollectiveFingerprint,
  clearCachedInsights,
  INSIGHTS_PAYLOAD_VERSION,
  loadAllSavedResults
} from "@/lib/insightCache";
import { subscribeInsightStatus, resetInsightStatus } from "@/lib/insightRunner";
import AppLayout from "@/components/instahealth/AppLayout";
import MedicalDisclaimer from "@/components/MedicalDisclaimer";
import TopBar from "@/components/instahealth/TopBar";
import AIDisclaimer from "@/components/instahealth/AIDisclaimer";
import InsightOverview from "@/components/instahealth/insights/InsightOverview";
import InsightFindings from "@/components/instahealth/insights/InsightFindings";
import InsightTrends from "@/components/instahealth/insights/InsightTrends";
import InsightSection from "@/components/instahealth/insights/InsightSection";
import InsightGroupedSection from "@/components/instahealth/insights/InsightGroupedSection";
import { OTHER_CATEGORY, matchMarker } from "@/lib/catalogue";
import { useCatalogue } from "@/lib/catalogueClient";
import GeneratedAt from "@/components/instahealth/insights/GeneratedAt";
import { fill, useNumberFormat } from "@/components/instahealth/insights/insightFormat";
import { useAuth } from "@/lib/AuthContext";
import { useI18n } from "@/lib/i18n";
import { englishInsightMarkerNames } from "@/lib/insightMarkerNames";

export default function AIInsights() {
  const { t, lang, formatDate } = useI18n();
  const fmt = useNumberFormat();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();

  const [phase, setPhase] = useState("loading"); // loading | noData | ready
  const [payload, setPayload] = useState(null);
  const [stale, setStale] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState(false);
  const [runStatus, setRunStatus] = useState("idle");

  const { markers: catalogueRows, index: markerIndex } = useCatalogue();
  // Places a finding / education entry in its catalogue group (also for insights saved before categories existed).
  const groupOfMarker = (markerId, name) => {
    const m = catalogueRows.find((x) => x.id === markerId) || matchMarker(name, markerIndex);
    return m ? { category: m.category, subcategory: m.subcategory, group: m.group_key || null } : { category: OTHER_CATEGORY };
  };

  const profile = { date_of_birth: user?.date_of_birth || null, gender: user?.gender || null };

  const fetchAll = async () => {
    const [markers, results] = await Promise.all([
      loadMarkers(),
      isAuthenticated ? loadAllSavedResults(user?.id) : []
    ]);
    return { markers, results };
  };

  // Opening this screen only ever LOADS what is already stored. The AI is
  // reached exclusively from generate() below, on an explicit tap.
  const load = async () => {
    setPhase("loading");
    setError(false);
    try {
      if (!isAuthenticated) {
        setPayload(null);
        setStale(false);
        setPhase("noData");
        return;
      }
      const { markers, results } = await fetchAll();
      if (!results.length) {
        setPayload(null);
        setStale(false);
        setPhase("noData");
        await clearCachedInsights().catch(() => null);
        return;
      }
      const record = await getCollectiveInsight(lang);
      const stored = record?.payload?.version === INSIGHTS_PAYLOAD_VERSION ? record.payload : null;
      setPayload(stored);
      setStale(
        Boolean(stored) && stored.lang === lang &&
          record.input_fingerprint !== computeCollectiveFingerprint(markers, results, lang, profile)
      );
      setPhase("ready");
    } catch {
      setError(true);
      setPhase("ready");
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, isAuthenticated, user?.date_of_birth, user?.gender]);

  // Background generation (started by a save elsewhere in the app): show its
  // status here and pick up the stored insights the moment they are ready.
  useEffect(() => {
    let previous = null;
    const unsubscribe = subscribeInsightStatus((next) => {
      const changed = previous !== null && next !== previous;
      previous = next;
      setRunStatus(next);
      if (changed && next === "ready") load();
    });
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, isAuthenticated, user?.date_of_birth, user?.gender]);

  const generate = async () => {
    if (generating) return;
    setGenerating(true);
    setError(false);
    try {
      const { markers, results } = await fetchAll();
      if (!results.length) {
        setPayload(null);
        setStale(false);
        setPhase("noData");
        await clearCachedInsights().catch(() => null);
        return;
      }
      const { payload: saved } = await generateCollectiveInsights({ markers, results, lang, profile });
      setPayload(saved);
      setStale(false);
      setPhase("ready");
      resetInsightStatus();
    } catch {
      // Old insights stay on screen; only an error message is added.
      setError(true);
    } finally {
      setGenerating(false);
    }
  };

  const narrative = englishInsightMarkerNames(payload?.narrative || {}, catalogueRows.map(marker => ({ id: marker.id, name: marker.name, nameAr: marker.name_ar })));
  const languageMismatch = Boolean(payload?.lang && payload.lang !== lang);
  const displayMarker = (entry) => {
    const marker = catalogueRows.find((item) => item.id === entry.markerId) || matchMarker(entry.marker, markerIndex);
    return marker?.name || entry.marker;
  };
  const education = (narrative.education || []).map((entry) => ({
    ...groupOfMarker(entry.markerId, entry.marker),
    text: `${displayMarker(entry)}: ${entry.explanation}`
  }));
  const factors = (narrative.factors || []).flatMap((entry) => [
    ...(entry.factors || []).map((factor) => ({
      ...groupOfMarker(entry.markerId, entry.marker),
      text: `${displayMarker(entry)}: ${factor}`
    })),
    ...(entry.doctorNote ? [{ ...groupOfMarker(entry.markerId, entry.marker), text: `${displayMarker(entry)}: ${entry.doctorNote}` }] : [])
  ]);
  const historyItems = (narrative.history || []).map((entry) => ({
    ...groupOfMarker(entry.markerId, entry.marker),
    text: `${displayMarker(entry)}: ${entry.summary}`
  }));
  const monitorItems = (narrative.monitorNext || []).map((entry) => ({
    ...groupOfMarker(entry.markerId, entry.marker),
    text: `${displayMarker(entry)}: ${entry.note}`
  }));
  const related = (narrative.relatedMarkers || []).map((entry) =>
    typeof entry === "string" ? { category: OTHER_CATEGORY, text: entry } : { category: entry?.category || OTHER_CATEGORY, text: entry?.note || "" }
  ).filter((entry) => entry.text);

  const dataQuality = [...(narrative.dataQualityNotes || [])];
  if (payload?.dataQuality?.missingMarkers) {
    dataQuality.push(fill(t("insights.dqMissing"), { n: fmt(payload.dataQuality.missingMarkers) }));
  }
  if (payload?.dataQuality?.oldestDate) {
    dataQuality.push(
      fill(t("insights.dqOldest"), {
        date: formatDate(payload.dataQuality.oldestDate, { day: "numeric", month: "short", year: "numeric" })
      })
    );
  }
  if (payload?.dataQuality?.uncertainCount) {
    dataQuality.push(fill(t("insights.dqUncertain"), { n: fmt(payload.dataQuality.uncertainCount) }));
  }

  return (
    <AppLayout>
      <TopBar showBack />
      <div className="px-4 pt-4 pb-6" dir={lang === "ar" ? "rtl" : "ltr"}>
        <MedicalDisclaimer className="mb-3" />
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-primary" />
            <h1 className="text-2xl font-bold text-slate-900">{t("insights.title")}</h1>
          </div>
          {payload && (
            <button
              onClick={generate}
              disabled={generating}
              className="flex items-center gap-1 text-xs font-medium text-primary disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${generating ? "animate-spin" : ""}`} />
              {t("insights.refresh")}
            </button>
          )}
        </div>
        <p className="text-sm text-slate-400 mt-1">{t("insights.subtitle")}</p>

        {runStatus === "generating" && (
          <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            {t("insights.generating")}
          </div>
        )}

        {phase === "loading" ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
            <p className="text-sm text-slate-400 mt-3">{t("insights.loading")}</p>
          </div>
        ) : phase === "noData" ? (
          <div className="mt-12 text-center">
            <span className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto">
              <Sparkles className="w-8 h-8 text-primary" />
            </span>
            <p className="text-sm text-slate-500 mt-4 max-w-[280px] mx-auto leading-relaxed">
              {t("insights.emptyNoData")}
            </p>
            <button
              onClick={() => navigate("/add")}
              className="mt-5 px-5 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold inline-flex items-center gap-2"
            >
              <UploadCloud className="w-4 h-4" /> {t("insights.addResult")}
            </button>
          </div>
        ) : (
          <>
            {languageMismatch && (
              <div className="mt-4 rounded-xl bg-amber-50 border border-amber-100 p-3 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                <div className="flex-1">
                  <p className="text-xs text-amber-800 leading-relaxed">
                    {fill(t("insights.languageChanged"), {
                      from: t(payload.lang === "ar" ? "insights.languageArabic" : "insights.languageEnglish"),
                      to: t(lang === "ar" ? "insights.languageArabic" : "insights.languageEnglish")
                    })}
                  </p>
                  <button onClick={generate} disabled={generating} className="mt-1.5 text-xs font-semibold text-amber-900 underline disabled:opacity-50">
                    {t("insights.refresh")}
                  </button>
                </div>
              </div>
            )}

            {stale && !languageMismatch && (
              <div className="mt-4 rounded-xl bg-amber-50 border border-amber-100 p-3 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                <div className="flex-1">
                  <p className="text-xs text-amber-800 leading-relaxed">{t("insights.changed")}</p>
                  <button
                    onClick={generate}
                    disabled={generating}
                    className="mt-1.5 text-xs font-semibold text-amber-900 underline disabled:opacity-50"
                  >
                    {t("insights.refresh")}
                  </button>
                </div>
              </div>
            )}

            {(error || runStatus === "error") && (
              <div className="mt-4 rounded-xl bg-rose-50 border border-rose-100 p-3 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-500 mt-0.5 shrink-0" />
                <div className="flex-1">
                  <p className="text-xs text-rose-700 leading-relaxed">{t("insights.failed")}</p>
                  <button
                    onClick={generate}
                    disabled={generating}
                    className="mt-1.5 text-xs font-semibold text-rose-800 underline disabled:opacity-50"
                  >
                    {t("insights.retry")}
                  </button>
                </div>
              </div>
            )}

            {!payload ? (
              <div className="mt-10 text-center">
                <span className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto">
                  <Sparkles className="w-8 h-8 text-primary" />
                </span>
                {generating || runStatus === "generating" ? (
                  <>
                    <h2 className="font-bold text-slate-900 mt-4">{t("insights.generating")}</h2>
                    <Loader2 className="w-5 h-5 text-primary animate-spin mx-auto mt-3" />
                  </>
                ) : (
                  <>
                    <h2 className="font-bold text-slate-900 mt-4">{t("insights.emptyTitle")}</h2>
                    <p className="text-sm text-slate-400 mt-1 max-w-[260px] mx-auto">{t("insights.emptyBody")}</p>
                    <button
                      onClick={generate}
                      className="mt-5 px-5 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold inline-flex items-center gap-2"
                    >
                      <Sparkles className="w-4 h-4" /> {t("insights.generate")}
                    </button>
                  </>
                )}
              </div>
            ) : (
              <div className="space-y-4 mt-5">
                <InsightOverview stats={payload.stats} overview={narrative.overview} />
                <InsightFindings findings={payload.keyFindings} groupOfMarker={groupOfMarker} />
                <InsightTrends trends={payload.trends} groupOfMarker={groupOfMarker} />
                <InsightGroupedSection
                  icon={BookOpen}
                  title={t("insights.education")}
                  items={education}
                  tone="text-blue-500"
                  bg="bg-blue-50"
                />
                <InsightGroupedSection
                  icon={Activity}
                  title={t("insights.factors")}
                  items={factors}
                  tone="text-amber-500"
                  bg="bg-amber-50"
                />
                <InsightGroupedSection
                  icon={History}
                  title={t("insights.historyAnalysis")}
                  items={historyItems}
                  tone="text-purple-500"
                  bg="bg-purple-50"
                />
                <InsightGroupedSection
                  icon={Link2}
                  title={t("insights.related")}
                  items={related}
                  tone="text-purple-500"
                  bg="bg-purple-50"
                />
                <InsightSection
                  icon={HeartPulse}
                  title={t("insights.lifestyle")}
                  items={narrative.lifestyle}
                  tone="text-emerald-500"
                  bg="bg-emerald-50"
                />
                <InsightSection
                  icon={HelpCircle}
                  title={t("insights.questions")}
                  items={narrative.questions}
                  tone="text-amber-500"
                  bg="bg-amber-50"
                />
                <InsightSection
                  icon={CalendarClock}
                  title={t("insights.followUp")}
                  items={narrative.followUp}
                  tone="text-sky-500"
                  bg="bg-sky-50"
                />
                <InsightGroupedSection
                  icon={Eye}
                  title={t("insights.monitorNext")}
                  items={monitorItems}
                  tone="text-sky-500"
                  bg="bg-sky-50"
                />
                <InsightSection
                  icon={ShieldAlert}
                  title={t("insights.dataQuality")}
                  items={dataQuality}
                  tone="text-slate-500"
                  bg="bg-slate-100"
                />
                <AIDisclaimer />
                <GeneratedAt iso={payload.generatedAt} />
              </div>
            )}
          </>
        )}
      </div>
    </AppLayout>
  );
}