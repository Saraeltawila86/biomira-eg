import { useEffect, useState } from "react";
import { useNavigate } from "@/lib/router";
import { FileText, Loader2, UploadCloud } from "lucide-react";
import { api } from "@/api/client";
import AppLayout from "@/components/instahealth/AppLayout";
import TopBar from "@/components/instahealth/TopBar";
import { openAttachment } from "@/lib/attachment";
import { useAuth } from "@/lib/AuthContext";
import { useI18n } from "@/lib/i18n";

/** One entry per uploaded lab report file, built from the results it produced. */
export default function Reports() {
  const navigate = useNavigate();
  const { t, formatDate } = useI18n();
  const { user, isAuthenticated } = useAuth();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        // Reports are personal documents: a guest simply has none.
        if (!isAuthenticated) {
          setReports([]);
          return;
        }
        const page = await api.entities.TestResult.filter(
          { created_by_id: user?.id },
          { sort: "-test_date", limit: 500 }
        );
        const grouped = new Map();
        for (const r of page.items || []) {
          if (!r.attachment_url) continue;
          const entry =
            grouped.get(r.attachment_url) ||
            { url: r.attachment_url, count: 0, first: r.test_date, last: r.test_date, lab: "" };
          entry.count += 1;
          if (r.test_date && r.test_date < entry.first) entry.first = r.test_date;
          if (r.test_date && r.test_date > entry.last) entry.last = r.test_date;
          if (!entry.lab && r.laboratory_name) entry.lab = r.laboratory_name;
          grouped.set(r.attachment_url, entry);
        }
        setReports([...grouped.values()].sort((a, b) => (a.last < b.last ? 1 : -1)));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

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
            {reports.map((report) => (
              <button
                key={report.url}
                onClick={() => openAttachment(report.url)}
                className="w-full bg-white rounded-2xl p-4 flex items-center gap-3 text-start"
              >
                <span className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5 text-primary" />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-semibold text-slate-900">
                    {report.lab || t("reports.title")}
                  </span>
                  <span className="block text-xs text-slate-400 mt-0.5">
                    {formatDate(report.last, { month: "short", day: "numeric", year: "numeric" })} ·{" "}
                    {report.count} {t("reports.resultCount")}
                  </span>
                </span>
                <span className="text-xs font-medium text-primary shrink-0">{t("reports.open")}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}