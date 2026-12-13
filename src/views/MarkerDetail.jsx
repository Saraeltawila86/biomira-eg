import { useEffect, useState, useRef } from "react";
import { useParams, useNavigate } from "@/lib/router";
import { Paperclip, Trash2, Sparkles, Loader2, RefreshCw } from "lucide-react";
import { api } from "@/api/client";
import { loadOrGenerateMarkerInsights, formatGeneratedAgo } from "@/lib/insightCache";
import AppLayout from "@/components/instahealth/AppLayout";
import TopBar from "@/components/instahealth/TopBar";
import MarkerIcon from "@/components/instahealth/MarkerIcon";
import StatusBadge from "@/components/instahealth/StatusBadge";
import TrendChart from "@/components/instahealth/TrendChart";
import ReferenceRangeBar from "@/components/instahealth/ReferenceRangeBar";
import AIDisclaimer from "@/components/instahealth/AIDisclaimer";
import { openAttachment } from "@/lib/attachment";
import { resolveLimits, formatLimits, statusForResult } from "@/lib/referenceRange";
import CategoryBadge from "@/components/instahealth/CategoryBadge";
import { linkResults } from "@/lib/catalogue";
import { loadMarkers } from "@/lib/catalogueClient";
import { useAuth } from "@/lib/AuthContext";
import { useI18n } from "@/lib/i18n";
import { fillText } from "@/lib/i18nCatalogue";
import ResultMeta from "@/components/ResultMeta";

export default function MarkerDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t, formatDate, lang } = useI18n();
  const { user, isAuthenticated } = useAuth();
  const [marker, setMarker] = useState(null);
  const [allMarkers, setAllMarkers] = useState([]);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [insights, setInsights] = useState(null);
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [insightsError, setInsightsError] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const fileInputRef = useRef(null);
  const [uploadTarget, setUploadTarget] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        // The catalogue is public reference data; results belong to an account.
        const [all, page] = await Promise.all([
          loadMarkers(),
          isAuthenticated
            ? api.entities.TestResult.filter({ created_by_id: user?.id }, { sort: "-test_date", limit: 1000 })
            : { items: [] }
        ]);
        const linked = linkResults(all, page.items || []);
        // "custom:<name>" pages show a test the catalogue doesn't have (Other / Uncategorized).
        const m = String(id).startsWith("custom:")
          ? linked.customMarkers.find(c => c.id === id) || null
          : all.find(x => x.id === id) || await api.entities.Marker.get(id);
        setAllMarkers(all);
        setMarker(m);
        const list = !m ? [] : linked.history.has(m.id)
          ? [...linked.history.get(m.id)].reverse()
          : (page.items || []).filter(r => r.marker_id === m.id);
        setResults(list);
      } catch {
        setMarker(null);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const [insightRecord, setInsightRecord] = useState(null);
  const [insightNotice, setInsightNotice] = useState("");

  useEffect(() => {
    if (!marker || results.length === 0) return;
    let cancelled = false;
    (async () => {
      setInsightsLoading(true);
      setInsightsError(false);
      try {
        const { insights: data, record, stale, languageMismatch } = await loadOrGenerateMarkerInsights(marker, results, { lang });
        if (cancelled) return;
        setInsights(data);
        setInsightRecord(record);
        setInsightNotice(languageMismatch ? "language" : stale ? "stale" : "");
      } catch {
        if (!cancelled) { setInsights(null); setInsightsError(true); }
      } finally {
        if (!cancelled) setInsightsLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [marker, results, lang]);

  const handleRegenerate = async () => {
    if (!marker || results.length === 0) return;
    setInsightsLoading(true);
    setInsightsError(false);
    try {
      const { insights: data, record } = await loadOrGenerateMarkerInsights(marker, results, { force: true, lang });
      setInsights(data);
      setInsightRecord(record);
      setInsightNotice("");
    } catch {
      setInsightsError(true);
    } finally {
      setInsightsLoading(false);
    }
  };

  const handleAttachmentClick = (r) => {
    if (r.attachment_url) {
      openAttachment(r.attachment_url);
    } else {
      setUploadTarget(r);
      fileInputRef.current?.click();
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !uploadTarget) return;
    try {
      const { file_url } = await api.integrations.Core.UploadPublicFile({ file });
      await api.entities.TestResult.update(uploadTarget.id, { attachment_url: file_url });
      setResults(prev => prev.map(r => r.id === uploadTarget.id ? { ...r, attachment_url: file_url } : r));
    } catch (err) {
      console.error(err);
    } finally {
      setUploadTarget(null);
      e.target.value = "";
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.entities.TestResult.delete(deleteTarget.id);
      // Deleting never generates: the AI Insights screen flags the change and
      // offers a manual refresh instead.
      setResults(prev => prev.filter(r => r.id !== deleteTarget.id));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <AppLayout><TopBar showBack />
        <div className="p-4"><div className="h-40 bg-white rounded-2xl animate-pulse" /></div>
      </AppLayout>
    );
  }

  if (!marker) {
    return (
      <AppLayout><TopBar showBack />
        <div className="p-4 text-center text-slate-400">{t("detail.notFound")}</div>
      </AppLayout>
    );
  }

  const latest = results[0];
  // A cell type with an absolute count and a percentage: the two forms switch
  // here, and the page opens on the absolute count.
  const familySiblings = marker?.family_key
    ? allMarkers.filter(m => m.family_key === marker.family_key)
    : [];

  return (
    <AppLayout>
      <TopBar showBack />
      <input ref={fileInputRef} type="file" accept="image/*,.pdf" onChange={handleFileUpload} className="hidden" />
      <div className="px-4 pt-4 pb-6">
        <div className="flex items-center gap-3">
          <MarkerIcon marker={marker} size="lg" />
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-slate-900" dir="auto">{marker.name}</h1>
            {marker.subtitle && <p className="text-sm text-slate-400">{marker.subtitle}</p>}
            <CategoryBadge category={marker.category} subcategory={marker.subcategory} className="mt-1" />
          </div>
        </div>

        {familySiblings.length > 1 && (
          <div className="mt-3 inline-flex rounded-full bg-slate-100 p-0.5">
            {familySiblings.map(m => (
              <button
                key={m.id}
                type="button"
                onClick={() => navigate(`/marker/${encodeURIComponent(m.id)}`)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                  m.id === marker.id ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
                }`}
              >
                {m.marker_form === "absolute" ? t("scan.formAbsolute") : t("scan.formPercent")}
              </button>
            ))}
          </div>
        )}

        {/* Latest result */}
        {latest ? (
          <div className="mt-4 bg-white rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-500">{t("detail.latest")}</span>
              <StatusBadge status={statusForResult(latest, marker)} />
            </div>
            <p className="text-3xl font-bold text-slate-900 mt-2">{latest.value} <span className="text-lg font-normal text-slate-400">{latest.unit}</span></p>
            <ResultMeta result={latest} className="mt-1 text-xs text-slate-400" />
            {latest.category_used && (
              <p className="mt-1 inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700" dir="auto">
                {latest.category_used}
              </p>
            )}
            <div className="mt-4 pt-4 border-t border-slate-50 flex items-center justify-between">
              <span className="text-sm text-slate-500">{t("detail.refRange")}</span>
              <span className="text-sm font-medium text-slate-900">
                {formatLimits(resolveLimits(latest, marker).lowerLimit, resolveLimits(latest, marker).upperLimit)} {latest.unit || marker.unit}
              </span>
            </div>
            <ReferenceRangeBar
              value={latest.value}
              refLower={resolveLimits(latest, marker).lowerLimit}
              refUpper={resolveLimits(latest, marker).upperLimit}
              unit={latest.unit || marker.unit}
              status={latest.status}
            />
          </div>
        ) : (
          <div className="mt-4 bg-white rounded-2xl p-5 text-center">
            <p className="text-sm text-slate-400">{t("detail.noResults")}</p>
            <button onClick={() => navigate("/add/manual")} className="mt-3 px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium">{t("detail.addResult")}</button>
          </div>
        )}

        {/* Trend chart */}
        {results.length >= 1 && (
          <div className="mt-4 bg-white rounded-2xl p-4">
            <div className="flex items-center justify-between gap-2 mb-2">
              <h2 className="font-bold text-slate-900">{t("detail.historical")}</h2>
              <CategoryBadge category={marker.category} subcategory={marker.subcategory} />
            </div>
            <TrendChart
              results={results}
              optimalLower={marker.optimal_lower}
              optimalUpper={marker.optimal_upper}
              unit={marker.unit}
              markerName={marker.name}
              formatDate={formatDate}
            />
          </div>
        )}

        {/* AI Insights */}
        {results.length > 0 && (
          <div className="mt-4 bg-gradient-to-br from-blue-50 to-indigo-50 rounded-2xl p-4 border border-blue-100">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-primary" />
                <h2 className="font-bold text-slate-900">{t("detail.aiInsights")}</h2>
              </div>
              <button onClick={handleRegenerate} disabled={insightsLoading} className="flex items-center gap-1 text-xs font-medium text-primary disabled:opacity-50">
                <RefreshCw className={`w-3.5 h-3.5 ${insightsLoading ? "animate-spin" : ""}`} />
                {t(insights ? "insights.regenerate" : "detail.generateInsights")}
              </button>
            </div>
            {insightNotice && !insightsLoading && (
              <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">
                {insightNotice === "language"
                  ? fillText(t("insights.languageChanged"), {
                      from: t(insightRecord?.language === "ar" ? "insights.languageArabic" : "insights.languageEnglish"),
                      to: t(lang === "ar" ? "insights.languageArabic" : "insights.languageEnglish")
                    })
                  : t("insights.changed")}
              </div>
            )}
            {insightsError && !insightsLoading && (
              <p role="alert" className="mb-2 text-sm text-destructive">{t("detail.noInsights")}</p>
            )}
            {insightsLoading ? (
              <div className="flex items-center gap-2 text-sm text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin" /> {t("detail.generatingInsights")}
              </div>
            ) : insights ? (
              <ul className="space-y-2">
                {insights.map((insight, i) => (
                  <li key={i} className="text-sm text-slate-700 flex items-start gap-2">
                    <span className="text-primary mt-0.5">•</span> <span dir="auto">{insight}</span>
                  </li>
                ))}
              </ul>
            ) : (
              !insightsError && <p className="text-sm text-slate-400">{t("detail.insightsNotGenerated")}</p>
            )}
            {insights && !insightsLoading && <AIDisclaimer className="mt-3" />}
            {insightRecord?.updated_date && !insightsLoading && insights && (
              <p className="text-xs text-slate-400 mt-3 pt-3 border-t border-blue-100">
                {t("insights.generated")} {formatGeneratedAgo(insightRecord.updated_date, lang)}
              </p>
            )}
          </div>
        )}

        {/* Historical results */}
        {results.length > 0 && (
          <>
            <h2 className="font-bold text-slate-900 mt-6 mb-3">{t("detail.historical")}</h2>
            <div className="bg-white rounded-2xl overflow-hidden">
              {results.map(r => (
                <div key={r.id} className="flex items-center justify-between px-4 py-3 border-b border-slate-50 last:border-0">
                  <div className="flex-1">
                    <p className="text-sm font-medium text-slate-900">{r.value} {r.unit}</p>
                    <ResultMeta result={r} className="text-xs text-slate-400" />
                    {r.category_used && <p className="text-[11px] font-medium text-slate-600" dir="auto">{r.category_used}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={r.status} />
                    {r.attachment_url && (
                      <button onClick={() => handleAttachmentClick(r)} className="p-1.5 text-primary hover:text-primary/80" title={t("detail.viewAttachment")}>
                        <Paperclip className="w-4 h-4 text-primary" />
                      </button>
                    )}
                    <button onClick={() => setDeleteTarget(r)} className="p-1.5 text-slate-400 hover:text-rose-500">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Delete confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDeleteTarget(null)} />
          <div className="relative bg-white rounded-2xl p-6 w-full max-w-xs text-center">
            <div className="w-12 h-12 rounded-full bg-rose-50 flex items-center justify-center mx-auto mb-3">
              <Trash2 className="w-6 h-6 text-rose-500" />
            </div>
            <p className="font-semibold text-slate-900 mb-1">{t("detail.deleteResult")}</p>
            <p className="text-sm text-slate-400 mb-5">{deleteTarget.value} {deleteTarget.unit} · {formatDate(deleteTarget.test_date, { month: "short", day: "numeric", year: "numeric" })}</p>
            <div className="flex gap-2">
              <button onClick={() => setDeleteTarget(null)} className="flex-1 py-3 rounded-xl border border-slate-200 text-slate-600 font-medium text-sm">{t("detail.cancel")}</button>
              <button onClick={confirmDelete} disabled={deleting} className="flex-1 py-3 rounded-xl bg-rose-500 text-white font-semibold text-sm disabled:opacity-50">{t("detail.delete")}</button>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}