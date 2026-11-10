import { useEffect, useState, useRef } from "react";
import { useNavigate } from "@/lib/router";
import { ChevronDown, TrendingUp, TrendingDown, Minus, Paperclip, Trash2, MoreVertical } from "lucide-react";
import { api } from "@/api/client";
import AppLayout from "@/components/instahealth/AppLayout";
import TopBar from "@/components/instahealth/TopBar";
import MarkerIcon from "@/components/instahealth/MarkerIcon";
import StatusBadge from "@/components/instahealth/StatusBadge";
import TrendChart from "@/components/instahealth/TrendChart";
import StatusLegend from "@/components/instahealth/StatusLegend";
import { CATEGORIES, getTrendColor } from "@/lib/healthUtils";
import { referenceDisplay } from "@/lib/referenceRange";
import { openAttachment } from "@/lib/attachment";
import { useAuth } from "@/lib/AuthContext";
import { useI18n } from "@/lib/i18n";

export default function History() {
  const navigate = useNavigate();
  const { t, formatDate } = useI18n();
  const { user, isAuthenticated } = useAuth();
  const [markers, setMarkers] = useState([]);
  const [results, setResults] = useState([]);
  const [activeCat, setActiveCat] = useState("Core");
  const [expanded, setExpanded] = useState(null);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const fileInputRef = useRef(null);
  const [uploadTarget, setUploadTarget] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        // Guests browse the marker catalog; results load only for a signed-in account.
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

  const tabs = [...CATEGORIES];
  const tabLabel = (tab) => t(`cat.${tab}`);

  const filtered = markers.filter(m => CATEGORIES.includes(activeCat) ? m.category === activeCat : true);

  // Group Core markers by sub-category
  const groupedFiltered = [];
  let lastSub = null;
  for (const m of filtered) {
    if (m.subcategory && m.subcategory !== lastSub) {
      groupedFiltered.push({ type: "header", label: m.subcategory });
      lastSub = m.subcategory;
    }
    groupedFiltered.push({ type: "marker", marker: m });
  }

  // Match by stable id, falling back to name (same linking as Dashboard/MarkerDetail)
  const resultsFor = (marker) => results
    .filter(r => r.marker_id === marker.id || r.marker_name === marker.name)
    .sort((a, b) => new Date(b.test_date) - new Date(a.test_date));

  const trend = (marker) => {
    const rs = resultsFor(marker);
    if (rs.length < 2) return { dir: "stable", pct: 0 };
    const diff = rs[0].value - rs[1].value;
    const pct = rs[1].value ? Math.round((diff / rs[1].value) * 1000) / 10 : 0;
    return { dir: diff > 0 ? "up" : diff < 0 ? "down" : "stable", pct: Math.abs(pct) };
  };

  const trendColor = (marker, dir) => getTrendColor(marker, dir);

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

  return (
    <AppLayout>
      <TopBar right={
        <div className="flex items-center gap-2">
          <button onClick={() => navigate("/settings")} className="p-1 text-slate-600">
            <MoreVertical className="w-5 h-5" />
          </button>
          <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-white text-xs font-bold">M</div>
        </div>
      } />
      <div className="px-4 pt-4 pb-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-slate-900">{t("history.title")}</h1>
          <span className="text-xs text-slate-400">{t("history.tapHint")}</span>
        </div>

        <div className="flex gap-2 mt-4 overflow-x-auto pb-1">
          {tabs.map(tab => (
            <button
              key={tab}
              onClick={() => { setActiveCat(tab); setExpanded(null); }}
              className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition ${
                activeCat === tab ? "bg-primary text-white" : "bg-white text-slate-500 border border-slate-200"
              }`}
            >
              {tabLabel(tab)}
            </button>
          ))}
        </div>

        <div className="mt-4">
          <StatusLegend />
        </div>

        {loading ? (
          <div className="space-y-3 mt-4">{[1, 2, 3].map(i => <div key={i} className="h-16 bg-white rounded-2xl animate-pulse" />)}</div>
        ) : (
          <div className="space-y-2.5 mt-4">
            {groupedFiltered.map((item, gi) => {
              if (item.type === "header") {
                return <div key={`h-${gi}`} className="text-xs font-semibold text-slate-400 uppercase tracking-wide mt-4 mb-1 px-1">{item.label}</div>;
              }
              const m = item.marker;
              const rs = resultsFor(m);
              const latest = rs[0];
              const tr = trend(m);
              const isOpen = expanded === m.id;
              return (
                <div key={m.id} className="bg-white rounded-2xl overflow-hidden">
                  <button
                    onClick={() => setExpanded(isOpen ? null : m.id)}
                    className="w-full flex items-center gap-3 p-3.5 text-left"
                  >
                    <MarkerIcon name={m.name} />
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-slate-900 text-sm">{m.name}</p>
                      <p className="text-xs text-slate-400">{m.subtitle}</p>
                    </div>
                    {latest && (
                      <div className="text-right">
                        <p className="text-sm font-semibold text-slate-900">{latest.value} <span className="text-xs font-normal text-slate-400">{latest.unit}</span></p>
                        <p className={`text-xs font-medium flex items-center justify-end gap-0.5 ${trendColor(m, tr.dir)}`}>
                          {tr.dir === "up" && <TrendingUp className="w-3 h-3" />}
                          {tr.dir === "down" && <TrendingDown className="w-3 h-3" />}
                          {tr.dir === "stable" && <Minus className="w-3 h-3" />}
                          {tr.dir === "stable" ? t("history.stable") : `${tr.dir === "up" ? "↑" : "↓"} ${tr.pct}%`}
                        </p>
                      </div>
                    )}
                    <ChevronDown className={`w-4 h-4 text-slate-300 transition ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                  {isOpen && (
                    <div className="px-3.5 pb-3.5 border-t border-slate-50 pt-3">
                      {rs.length === 0 ? (
                        <p className="text-sm text-slate-400 py-2">{t("history.noResults")}</p>
                      ) : (
                        <>
                          {rs.length >= 2 && (
                            <div className="mb-3">
                              <TrendChart results={rs} optimalLower={m.optimal_lower} optimalUpper={m.optimal_upper} unit={m.unit} markerName={m.name} formatDate={formatDate} />
                            </div>
                          )}
                          <div className="space-y-1">
                            {rs.map(r => (
                              <div key={r.id} className="flex items-center justify-between px-2 py-2.5 border-b border-slate-50 last:border-0">
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium text-slate-900">{r.value} {r.unit}</p>
                                  <p className="text-xs text-slate-400">{formatDate(r.test_date, { month: "short", day: "numeric", year: "numeric" })}</p>
                                  <p className="text-xs text-slate-400 mt-0.5">Ref: {referenceDisplay(r, m)} {r.unit || m.unit}</p>
                                  {r.category_used && <p className="text-[11px] font-medium text-slate-600" dir="auto">{r.category_used}</p>}
                                </div>
                                <div className="flex items-center gap-1.5">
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
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <input ref={fileInputRef} type="file" accept="image/*,.pdf" onChange={handleFileUpload} className="hidden" />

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