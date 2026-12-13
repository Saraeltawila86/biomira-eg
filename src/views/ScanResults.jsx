import { useState, useRef, useEffect } from "react";
import { useNavigate, useSearchParams } from "@/lib/router";
import { Camera, UploadCloud, Loader2, CheckCircle2, Sparkles, ArrowRight, AlertTriangle, CalendarDays } from "lucide-react";
import AppLayout from "@/components/instahealth/AppLayout";
import TopBar from "@/components/instahealth/TopBar";
import ScanReviewItem from "@/components/instahealth/ScanReviewItem";
import AIDisclaimer from "@/components/instahealth/AIDisclaimer";
import StatusLegend from "@/components/instahealth/StatusLegend";
import { CategoryHeader, GroupHeader, SubcategoryHeader } from "@/components/instahealth/GroupHeaders";
import { OTHER_CATEGORY, cleanCategory, cleanSubcategory, formlessName, groupByCategory } from "@/lib/catalogue";
import { toLimitFields } from "@/lib/referenceRange";
import { namesLikelyMatch } from "@/lib/nameMatch";
import { resultErrors, countInvalid } from "@/lib/reviewValidation";
import { api } from "@/api/client";
import { useToast } from "@/components/ui/use-toast";
import { useI18n } from "@/lib/i18n";
import { requestInsightGeneration } from "@/lib/insightRunner";
import { duplicatePairs } from "@/lib/duplicates";
import { loadAllSavedResults } from "@/lib/resultHistory";
import DuplicateResolutionDialog from "@/components/DuplicateResolutionDialog";
import { fillText } from "@/lib/i18nCatalogue";
import { timeOfDayFromTime } from "@/lib/resultTime";
import { todayISO } from "@/lib/retest";

const todayStr = todayISO;

export default function ScanResults() {
  const [params] = useSearchParams();
  const mode = params.get("mode") === "upload" ? "upload" : "camera";
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t, lang } = useI18n();
  const fileRef = useRef(null);

  const [stage, setStage] = useState("idle"); // idle | scanning | review | saving
  const [results, setResults] = useState([]);
  const [reportDate, setReportDate] = useState("");
  const [nameMismatch, setNameMismatch] = useState(false);
  const [patientName, setPatientName] = useState("");
  const [labComment, setLabComment] = useState("");
  const [error, setError] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [user, setUser] = useState(null);
  const [savedResults, setSavedResults] = useState([]);
  const [duplicatePair, setDuplicatePair] = useState(null);
  const [duplicateBusy, setDuplicateBusy] = useState(false);

  useEffect(() => {
    api.auth.me().then(async (me) => {
      setUser(me);
      if (me?.id) {
        const rows = await loadAllSavedResults(me.id).catch(() => []);
        setSavedResults(rows);
      }
    }).catch(() => {});
  }, []);

  const accept = mode === "camera" ? "image/*" : "image/*,application/pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.rtf";
  const capture = mode === "camera" ? "environment" : undefined;

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setError("");
    setStage("scanning");
    try {
      if (file.type.startsWith("image/")) setPreviewUrl(URL.createObjectURL(file));
      const { file_uri } = await api.integrations.Core.UploadPrivateFile({ file });
      setAttachmentUrl(file_uri);
      const res = await api.functions.invoke("extractLabResults", { file_uri });
      const extracted = res.data?.results || [];
      if (!extracted.length) {
        setError(t("scan.noResults"));
        setStage("idle");
        return;
      }
      const report = res.data?.report || {};
      const date = report.report_date || todayStr();
      const onReport = report.patient_name || "";
      setPatientName(onReport);
      setLabComment(report.lab_comment || "");
      setReportDate(date);
      setNameMismatch(namesLikelyMatch(onReport, user?.full_name) === false);
      setResults(extracted.map((r, i) => {
        const testTime = r.test_time || report.collection_time || null;
        return {
          ...r,
          test_date: date,
          test_time: testTime,
          time_of_day: timeOfDayFromTime(testTime),
          time_needs_verify: Boolean(testTime),
          context_tag: null,
          _row: i,
          source: mode === "camera" ? "OCR_CAMERA" : "OCR_UPLOAD",
          attachment_url: attachmentUrl
        };
      }));
      setStage("review");
    } catch (err) {
      setError(err.message || "Failed to scan the report. Please try again.");
      setStage("idle");
    }
  };

  const updateResult = (row, next) => setResults((rs) => rs.map((r) => (r._row === row ? next : r)));
  const removeResult = (row) => setResults((rs) => rs.filter((r) => r._row !== row));
  const duplicates = duplicatePairs(results, savedResults, reportDate);
  const duplicateRows = new Set(duplicates.flatMap((pair) => [pair.a?._row, pair.b?._row]).filter((row) => row !== undefined));

  const resolveScanDuplicate = async (side, draft = duplicatePair) => {
    if (!draft || duplicateBusy) return;
    const keep = side === "a" ? draft.a : draft.b;
    const remove = side === "a" ? draft.b : draft.a;
    setDuplicateBusy(true);
    try {
      if (remove.id) {
        await api.functions.invoke("removeDuplicateForReplacement", { deleteId: remove.id });
        setSavedResults((current) => current.filter((result) => result.id !== remove.id));
      }
      if (remove._row !== undefined) removeResult(remove._row);
      setDuplicatePair(null);
      toast({ title: t("duplicate.resolved") });
    } catch (err) {
      toast({ title: err.message, variant: "destructive" });
    } finally {
      setDuplicateBusy(false);
    }
  };
  const keepBothScanResults = async (draft) => {
    if (duplicateBusy) return;
    setDuplicateBusy(true);
    try {
      const existing = [draft.a, draft.b].filter((result) => result.id);
      await Promise.all(existing.map((result) => api.entities.TestResult.update(result.id, {
        test_time: result.test_time || null,
        time_of_day: result.time_of_day || "not_specified"
      })));
      setResults((current) => current.map((result) => {
        const edited = [draft.a, draft.b].find((item) => item._row !== undefined && item._row === result._row);
        return edited || result;
      }));
      setSavedResults((current) => current.map((result) => {
        const edited = existing.find((item) => item.id === result.id);
        return edited ? { ...result, test_time: edited.test_time || null, time_of_day: edited.time_of_day || "not_specified" } : result;
      }));
      setDuplicatePair(null);
      toast({ title: t("duplicate.resolved") });
    } catch (err) {
      toast({ title: err.message, variant: "destructive" });
    } finally {
      setDuplicateBusy(false);
    }
  };

  // Review list grouped Category > Sub-category > group; unknown tests come last under Other.
  const groups = groupByCategory(results, (r) => ({ category: r.category, subcategory: r.subcategory, group: r.group_key }));

  const reviewItem = (r) => {
    const pair = duplicates.find((entry) => entry.a?._row === r._row || entry.b?._row === r._row);
    return (
      <div key={r._row}>
        {duplicateRows.has(r._row) && pair && (
          <button
            type="button"
            onClick={() => setDuplicatePair(pair)}
            className="mb-1 w-full rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-start text-[11px] font-medium leading-relaxed text-amber-800"
          >
            {fillText(t("duplicate.note"), { marker: r.matched_marker_name || r.marker_name, date: reportDate })}
          </button>
        )}
        {duplicatePair && (duplicatePair.a?._row === r._row || (duplicatePair.a?._row === undefined && duplicatePair.b?._row === r._row)) && (
          <DuplicateResolutionDialog
            pair={duplicatePair}
            markerName={lang === "ar" ? r.matched_marker_name_ar || r.matched_marker_name : r.matched_marker_name || r.marker_name}
            busy={duplicateBusy}
            onKeep={resolveScanDuplicate}
            onKeepBoth={keepBothScanResults}
            onCancel={() => setDuplicatePair(null)}
          />
        )}
        <ScanReviewItem
          result={r}
          errors={resultErrors(r)}
          onChange={(next) => updateResult(r._row, next)}
          onRemove={() => removeResult(r._row)}
        />
      </div>
    );
  };

  // The two forms of one cell type are reviewed together, absolute count first.
  const renderRows = (items) => {
    const out = [];
    const done = new Set();
    for (const r of items) {
      if (!r.family_key) {
        out.push(reviewItem(r));
        continue;
      }
      if (done.has(r.family_key)) continue;
      done.add(r.family_key);
      const pair = items
        .filter((x) => x.family_key === r.family_key)
        .sort((a, b) => (a.marker_form === "absolute" ? 0 : 1) - (b.marker_form === "absolute" ? 0 : 1));
      if (pair.length < 2) {
        out.push(reviewItem(pair[0]));
        continue;
      }
      out.push(
        <div key={`family-${r.family_key}`} className="flex flex-col gap-2 rounded-2xl bg-slate-100/70 p-2">
          <p className="px-1 text-[11px] font-semibold text-slate-600" dir="auto">
            {formlessName(pair[0].matched_marker_name || pair[0].marker_name)}
          </p>
          {pair.map(reviewItem)}
        </div>
      );
    }
    return out;
  };

  const invalidCount = countInvalid(results);
  const canSave = results.length > 0 && !!reportDate && invalidCount === 0 && duplicates.length === 0;

  const saveAll = async () => {
    if (!canSave) return;
    setStage("saving");
    try {
      // Tests the catalogue doesn't have are saved as printed, under the group the member chose (or Other).
      const records = results.map((r) => {
        const limits = toLimitFields({ ...r, value: Number(r.value) }, r);
        const category = r.marker_id ? r.category : cleanCategory(r.category || OTHER_CATEGORY);
        return {
          marker_id: r.marker_id || null,
          marker_name: r.matched_marker_name || r.marker_name,
          subtitle: r.subtitle || "",
          category,
          subcategory: r.marker_id ? r.subcategory || null : cleanSubcategory(category, r.subcategory),
          value: Number(r.value),
          unit: r.unit || "",
          printed_value: r.printed_value != null ? Number(r.printed_value) : Number(r.value),
          printed_unit: r.printed_unit || r.unit || "",
          unit_note: r.unit_note || "",
          lab_comment: r.lab_comment || "",
          test_date: reportDate,
          test_time: r.test_time || null,
          time_of_day: r.time_of_day || "not_specified",
          context_tag: r.context_tag || null,
          ...limits,
          reference_uncertain: !!r.reference_uncertain,
          source: mode === "camera" ? "OCR_CAMERA" : "OCR_UPLOAD",
          laboratory_name: r.laboratory_name || "",
          uncertain: !!r.uncertain,
          attachment_url: attachmentUrl
        };
      });
      await api.entities.TestResult.bulkCreate(records);
      // One generation for the whole saved report, in the background.
      requestInsightGeneration();
      toast({ title: `${records.length} ${t("scan.saved")}` });
      navigate("/");
    } catch (err) {
      setError(err.message || "Failed to save results.");
      setStage("review");
    }
  };

  return (
    <AppLayout>
      <TopBar showBack />

      <div className="px-4 pt-6 pb-8">
        {stage === "idle" && (
          <div className="flex flex-col items-center text-center pt-10">
            <span className={`w-20 h-20 rounded-3xl ${mode === "camera" ? "bg-purple-50" : "bg-emerald-50"} flex items-center justify-center`}>
              {mode === "camera"
                ? <Camera className="w-10 h-10 text-purple-500" strokeWidth={1.8} />
                : <UploadCloud className="w-10 h-10 text-emerald-500" strokeWidth={1.8} />}
            </span>
            <h1 className="text-xl font-bold text-slate-900 mt-5">
              {mode === "camera" ? t("scan.scanTitle") : t("scan.uploadTitle")}
            </h1>
            <p className="text-sm text-slate-400 mt-2 max-w-[260px]">
              {mode === "camera" ? t("scan.cameraDesc") : t("scan.uploadDesc")}
            </p>

            <button
              onClick={() => fileRef.current?.click()}
              className="mt-8 w-full max-w-[300px] py-3.5 rounded-2xl bg-primary text-white font-semibold flex items-center justify-center gap-2 shadow-lg shadow-primary/30"
            >
              {mode === "camera" ? <Camera className="w-5 h-5" /> : <UploadCloud className="w-5 h-5" />}
              {mode === "camera" ? t("scan.openCamera") : t("scan.chooseFile")}
            </button>

            {error && <p className="text-sm text-rose-500 mt-4 max-w-[280px]">{error}</p>}

            <input
              ref={fileRef}
              type="file"
              accept={accept}
              capture={capture}
              className="hidden"
              onChange={handleFile}
            />
          </div>
        )}

        {stage === "scanning" && (
          <div className="flex flex-col items-center text-center pt-16">
            {previewUrl && (
              <img src={previewUrl} alt="Report preview" className="w-40 h-40 object-cover rounded-2xl shadow-md mb-6" />
            )}
            <Loader2 className="w-10 h-10 text-primary animate-spin" />
            <h2 className="text-lg font-bold text-slate-900 mt-5">{t("scan.reading")}</h2>
            <p className="text-sm text-slate-400 mt-1">{t("scan.readingSub")}</p>
          </div>
        )}

        {stage === "review" && (
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Sparkles className="w-5 h-5 text-amber-500" />
              <h1 className="text-xl font-bold text-slate-900">{t("scan.reviewTitle")}</h1>
            </div>
            <p className="text-sm text-slate-400">
              {results.length} {t("scan.reviewSub")}
            </p>

            <div className={`mt-4 rounded-2xl bg-white p-4 shadow-sm border ${reportDate ? "border-transparent" : "border-rose-300"}`}>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                  <CalendarDays className="w-3.5 h-3.5 text-primary" />
                  {t("scan.reportDate")}
                </span>
                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                  {t("scan.reportDateHint")}
                </span>
              </div>
              <input
                type="date"
                value={reportDate}
                onChange={(e) => setReportDate(e.target.value)}
                className={`mt-2 w-full rounded-xl border px-3 py-2 text-sm focus:outline-none focus:border-primary ${
                  reportDate ? "border-slate-200" : "border-rose-400 bg-rose-50"
                }`}
              />
              <p className="mt-1 text-[11px] text-slate-400">{t("scan.reportDateHelp")}</p>
              {!reportDate && <p className="text-[11px] text-rose-500">{t("scan.reportDateRequired")}</p>}
            </div>

            {nameMismatch && (
              <div className="mt-3 flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3">
                <AlertTriangle className="mt-0.5 w-4 h-4 shrink-0 text-amber-600" />
                <div className="text-[11px] leading-relaxed text-amber-800">
                  {t("scan.nameMismatch")}
                  {patientName && (
                    <span className="mt-1 block text-[10px] text-amber-700/80" dir="auto">
                      {t("scan.patientName")}: {patientName}
                    </span>
                  )}
                </div>
              </div>
            )}

            {labComment && (
              <div className="mt-3 rounded-2xl border border-slate-200 bg-white p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">{t("reports.labComment")}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                    {t("reports.labCommentBy")}
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600" dir="auto">
                  {labComment}
                </p>
              </div>
            )}

            <AIDisclaimer className="mt-4" />

            {duplicates.length > 0 && (
              <button
                type="button"
                onClick={() => setDuplicatePair(duplicates[0])}
                className="mt-4 min-h-11 w-full rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800"
              >
                {fillText(t("duplicate.banner"), { n: duplicates.length })}
              </button>
            )}

            <div className="flex flex-col gap-5 mt-5">
              {groups.map((g) => (
                <section key={g.category}>
                  <CategoryHeader category={g.category} note={g.subcategories.reduce((n, s) => n + s.items.length, 0)} className="mb-2" />
                  <div className="flex flex-col gap-3">
                    {g.subcategories.map((sub) => (
                      <div key={sub.key || "none"} className="flex flex-col gap-2">
                        <SubcategoryHeader category={g.category} subcategory={sub.key} />
                        {sub.groups.map((gr) => (
                          <div key={gr.key || "none"} className="flex flex-col gap-2">
                            {gr.key && (
                              <GroupHeader category={g.category} subcategory={sub.key} group={gr.key} />
                            )}
                            {renderRows(gr.items)}
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>

            <div className="mt-4">
              <StatusLegend />
            </div>

            {error && <p className="text-sm text-rose-500 mt-4">{error}</p>}

            {(!canSave || invalidCount > 0) && (
              <p className="mt-4 text-center text-xs text-rose-500">
                {duplicates.length > 0 ? t("duplicate.blockSave") : t("scan.missingFields")}
              </p>
            )}

            <button
              onClick={saveAll}
              disabled={!canSave}
              className="mt-3 w-full py-3.5 rounded-2xl bg-primary text-white font-semibold flex items-center justify-center gap-2 shadow-lg shadow-primary/30 disabled:opacity-40"
            >
              <CheckCircle2 className="w-5 h-5" />
              {t("scan.confirm")} ({results.length})
            </button>
            <button
              onClick={() => fileRef.current?.click()}
              className="mt-3 w-full py-3 rounded-2xl bg-slate-100 text-slate-600 font-medium flex items-center justify-center gap-2"
            >
              <ArrowRight className="w-4 h-4" /> {t("scan.scanAnother")}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept={accept}
              capture={capture}
              className="hidden"
              onChange={handleFile}
            />
          </div>
        )}

        {stage === "saving" && (
          <div className="flex flex-col items-center text-center pt-16">
            <Loader2 className="w-10 h-10 text-primary animate-spin" />
            <h2 className="text-lg font-bold text-slate-900 mt-5">{t("scan.saving")}</h2>
          </div>
        )}
      </div>
    </AppLayout>
  );
}