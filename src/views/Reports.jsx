import { useEffect, useState } from "react";
import { useNavigate } from "@/lib/router";
import { ChevronDown, ExternalLink, FileText, Loader2, Trash2, UploadCloud } from "lucide-react";
import { api } from "@/api/client";
import AppLayout from "@/components/instahealth/AppLayout";
import TopBar from "@/components/instahealth/TopBar";
import StatusBadge from "@/components/instahealth/StatusBadge";
import CategoryBadge from "@/components/instahealth/CategoryBadge";
import { CategoryHeader, GroupHeader, SubcategoryHeader } from "@/components/instahealth/GroupHeaders";
import { openAttachment } from "@/lib/attachment";
import { catalogueMarkers, groupByCategory, linkResults } from "@/lib/catalogue";
import { loadMarkers } from "@/lib/catalogueClient";
import { loadAllSavedResults } from "@/lib/resultHistory";
import { referenceDisplay, statusForResult } from "@/lib/referenceRange";
import { useAuth } from "@/lib/AuthContext";
import { useI18n } from "@/lib/i18n";
import { fillText } from "@/lib/i18nCatalogue";
import { useToast } from "@/components/ui/use-toast";
import ResultMeta from "@/components/ResultMeta";

/** One entry per uploaded lab report file, with its results grouped Category > Sub-category. */
export default function Reports() {
  const navigate = useNavigate();
  const { t, formatDate } = useI18n();
  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const [reports, setReports] = useState([]);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [loading, setLoading] = useState(true);
  const [openUrl, setOpenUrl] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        // Reports are personal documents: a guest simply has none.
        if (!isAuthenticated) {
          setReports([]);
          return;
        }
        const [markers, items] = await Promise.all([
          loadMarkers(),
          loadAllSavedResults(user?.id)
        ]);
        const linked = linkResults(markers, items);
        const byId = Object.fromEntries([...catalogueMarkers(markers), ...linked.customMarkers].map(m => [m.id, m]));
        const grouped = new Map();
        for (const r of items) {
          if (!r.attachment_url) continue;
          const marker = byId[linked.markerIdOf(r)] || null;
          const entry =
            grouped.get(r.attachment_url) ||
            { url: r.attachment_url, rows: [], first: r.test_date, last: r.test_date, lab: "", comment: "" };
          entry.rows.push({ result: r, marker });
          if (r.test_date && r.test_date < entry.first) entry.first = r.test_date;
          if (r.test_date && r.test_date > entry.last) entry.last = r.test_date;
          if (!entry.lab && r.laboratory_name) entry.lab = r.laboratory_name;
          // The laboratory's own comment section, shown once for the report.
          if (!entry.comment && r.lab_comment) entry.comment = r.lab_comment;
          grouped.set(r.attachment_url, entry);
        }
        setReports([...grouped.values()].sort((a, b) => (a.last < b.last ? 1 : -1)));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await api.functions.invoke("deleteUploadedReport", { attachmentUrl: deleteTarget.url });
      setReports((current) => current.filter((report) => report.url !== deleteTarget.url));
      toast({ title: t("reports.deleted") });
      setDeleteTarget(null);
    } catch {
      setDeleteError(t("reports.deleteFailed"));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppLayout>
      <TopBar showBack />
      <div className="px-4 pt-4 pb-6">
        <h1 className="text-2xl font-bold text-slate-900">{t("reports.title")}</h1>
        <p className="text-sm text-slate-400 mt-1">{t("reports.subtitle")}</p>

        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="w-7 h-7 text-primary animate-spin" />
          </div>
        ) : reports.length === 0 ? (
          <div className="mt-10 text-center">
            <span className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto">
              <FileText className="w-8 h-8 text-slate-400" />
            </span>
            <p className="text-sm text-slate-400 mt-4">{t("reports.empty")}</p>
            <button
              onClick={() => navigate("/add")}
              className="mt-5 px-5 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold inline-flex items-center gap-2"
            >
              <UploadCloud className="w-4 h-4" /> {t("reports.uploadCta")}
            </button>
          </div>
        ) : (
          <div className="mt-5 space-y-2.5">
            {reports.map((report) => {
              const open = openUrl === report.url;
              const groups = groupByCategory(report.rows, (row) => ({
                category: row.marker?.category || row.result.category,
                subcategory: row.marker ? row.marker.subcategory : row.result.subcategory,
                group: row.marker?.group_key || null
              }));
              return (
                <div key={report.url} className="bg-white rounded-2xl overflow-hidden">
                  <div className="flex items-center gap-1 p-2">
                    <button
                      type="button"
                      onClick={() => { setDeleteError(""); setDeleteTarget(report); }}
                      aria-label={t("reports.delete")}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-rose-500 hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setOpenUrl(open ? null : report.url)}
                      aria-expanded={open}
                      className="flex min-w-0 flex-1 items-center gap-3 p-2 text-start"
                    >
                      <span className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5 text-primary" />
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-semibold text-slate-900 truncate">
                          {report.lab || t("reports.title")}
                        </span>
                        <span className="block text-xs text-slate-400 mt-0.5">
                          {formatDate(report.last, { month: "short", day: "numeric", year: "numeric" })} ·{" "}
                          {report.rows.length} {t("reports.resultCount")}
                        </span>
                      </span>
                      <span className="text-xs font-medium text-primary shrink-0">{open ? t("reports.hideResults") : t("reports.showResults")}</span>
                      <ChevronDown className={`w-4 h-4 text-slate-300 transition ${open ? "rotate-180" : ""}`} />
                    </button>
                  </div>
                  {open && (
                    <div className="px-4 pb-4 border-t border-slate-50 pt-3 space-y-4">
                      <button
                        onClick={() => openAttachment(report.url)}
                        className="w-full py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-primary inline-flex items-center justify-center gap-2"
                      >
                        <ExternalLink className="w-4 h-4" /> {t("reports.openFile")}
                      </button>
                      {report.comment && (
                        <div className="rounded-xl bg-slate-50 p-3">
                          <p className="text-[11px] font-semibold text-slate-700">{t("reports.labComment")}</p>
                          <p className="text-xs text-slate-600 mt-1 leading-relaxed" dir="auto">{report.comment}</p>
                          <p className="text-[10px] text-slate-400 mt-1.5">{t("reports.labCommentBy")}</p>
                        </div>
                      )}
                      {groups.map((g) => (
                        <section key={g.category}>
                          <CategoryHeader category={g.category} note={g.subcategories.reduce((n, s) => n + s.items.length, 0)} className="mb-2" />
                          <div className="space-y-2.5">
                            {g.subcategories.map((sub) => (
                              <div key={sub.key || "none"} className="space-y-1.5">
                                <SubcategoryHeader category={g.category} subcategory={sub.key} className="mb-1" />
                                {sub.groups.map((gr) => (
                                  <div key={gr.key || "none"} className="space-y-1">
                                    {gr.key && (
                                      <GroupHeader category={g.category} subcategory={sub.key} group={gr.key} className="mb-1" />
                                    )}
                                    <div className="rounded-xl border border-slate-100 divide-y divide-slate-50">
                                      {gr.items.map(({ result: r, marker }) => (
                                        <button
                                          key={r.id}
                                          onClick={() => marker && navigate(`/marker/${encodeURIComponent(marker.id)}`)}
                                          className="w-full flex items-center gap-2 px-3 py-2.5 text-start"
                                        >
                                          <span className="flex-1 min-w-0">
                                            <span className="block text-sm font-medium text-slate-900 truncate" dir="auto">{marker?.name || r.marker_name}</span>
                                            <span className="block text-[11px] text-slate-400 truncate">
                                              {r.value} {r.unit} · {referenceDisplay(r, marker)} {r.unit}
                                            </span>
                                            {r.printed_unit && r.printed_unit !== r.unit && (
                                              <span className="block text-[10px] text-slate-400 truncate">
                                                {fillText(t("scan.asPrinted"), { value: r.printed_value ?? r.value, unit: r.printed_unit })}
                                              </span>
                                            )}
                                            <ResultMeta result={r} className="mt-0.5 text-[10px] text-slate-400" />
                                            {!marker?.catalogue_key && <CategoryBadge category={g.category} subcategory={sub.key} className="mt-0.5" />}
                                          </span>
                                          <StatusBadge status={statusForResult(r, marker)} />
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
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="delete-report-title">
          <button type="button" aria-label={t("detail.cancel")} className="absolute inset-0 bg-foreground/40" onClick={() => !deleting && setDeleteTarget(null)} />
          <div className="relative w-full max-w-sm rounded-3xl bg-white p-5 shadow-xl">
            <Trash2 className="h-7 w-7 text-rose-500" />
            <h2 id="delete-report-title" className="mt-3 text-lg font-bold text-heading">{t("reports.deleteTitle")}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{t("reports.deleteDesc")}</p>
            {deleteError && <p className="mt-3 text-xs leading-relaxed text-rose-600">{deleteError}</p>}
            <div className="mt-5 flex gap-3">
              <button type="button" disabled={deleting} onClick={() => setDeleteTarget(null)} className="min-h-11 flex-1 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700">
                {t("detail.cancel")}
              </button>
              <button type="button" disabled={deleting} onClick={confirmDelete} className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-destructive text-sm font-semibold text-destructive-foreground disabled:opacity-50">
                {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
                {t("detail.delete")}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
