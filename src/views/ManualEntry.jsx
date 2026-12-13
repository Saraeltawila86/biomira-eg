import { useState } from "react";
import { useNavigate } from "@/lib/router";
import { Check } from "lucide-react";
import { api } from "@/api/client";
import AppLayout from "@/components/instahealth/AppLayout";
import TopBar from "@/components/instahealth/TopBar";
import StatusBadge from "@/components/instahealth/StatusBadge";
import MarkerPicker from "@/components/instahealth/MarkerPicker";
import CategoryBadge from "@/components/instahealth/CategoryBadge";
import { standardLimitsFor, unitOptions, unitsMatch } from "@/lib/catalogue";
import { useCatalogue } from "@/lib/catalogueClient";
import { calculateStatusFromLimits, formatLimits, referenceTypeFor } from "@/lib/referenceRange";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/lib/AuthContext";
import { useI18n } from "@/lib/i18n";
import { fillText } from "@/lib/i18nCatalogue";
import { requestInsightGeneration } from "@/lib/insightRunner";
import DuplicateResolutionDialog from "@/components/DuplicateResolutionDialog";
import ResultTimeFields from "@/components/ResultTimeFields";
import ResultMeta from "@/components/ResultMeta";
import { duplicatePairs } from "@/lib/duplicates";
import { todayISO } from "@/lib/retest";

const asText = (v) => (v == null ? "" : String(v));

export default function ManualEntry() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const { catalogue } = useCatalogue();
  const [form, setForm] = useState({
    markerId: "", value: "", unit: "", test_date: todayISO(), test_time: null, time_of_day: "not_specified", context_tag: null, laboratory_name: "", notes: "",
    refLower: "", refUpper: "", rangeSource: "manual", reason: ""
  });
  const [review, setReview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [duplicatePair, setDuplicatePair] = useState(null);
  const [duplicateBusy, setDuplicateBusy] = useState(false);

  const selected = catalogue.find(m => m.id === form.markerId);
  // A cell type with an absolute count and a percentage: both forms are picked
  // here, so the member chooses which one the result is.
  const forms = selected?.family_key
    ? catalogue.filter(m => m.family_key === selected.family_key)
    : [];
  const limits = {
    lower: form.refLower === "" ? null : Number(form.refLower),
    upper: form.refUpper === "" ? null : Number(form.refUpper)
  };
  const hasLimit = limits.lower != null || limits.upper != null;
  const status = selected && form.value !== "" && hasLimit
    ? calculateStatusFromLimits(Number(form.value), limits.lower, limits.upper)
    : null;

  const canSubmit = Boolean(form.markerId && form.value !== "" && form.test_date && hasLimit);

  // Picking a marker pre-fills its catalogue unit and the standard range for the member's sex.
  const pickMarker = (m) => {
    const std = standardLimitsFor(m, user?.gender);
    setForm(f => ({
      ...f,
      markerId: m.id,
      unit: m.unit,
      refLower: asText(std.lower),
      refUpper: asText(std.upper),
      rangeSource: std.reason === "ok" ? "standard" : "manual",
      reason: std.reason === "ok" ? "" : std.reason
    }));
  };

  // The standard range only applies in the catalogue unit (e.g. not to glucose in mmol/L).
  const changeUnit = (unit) => {
    if (!selected) return;
    setForm(f => {
      if (!unitsMatch(unit, selected.unit)) {
        return f.rangeSource === "standard"
          ? { ...f, unit, refLower: "", refUpper: "", rangeSource: "manual", reason: "unit" }
          : { ...f, unit, reason: "unit" };
      }
      const blank = f.refLower === "" && f.refUpper === "";
      if (blank || f.reason === "unit") {
        const std = standardLimitsFor(selected, user?.gender);
        if (std.reason === "ok" && blank) {
          return { ...f, unit, refLower: asText(std.lower), refUpper: asText(std.upper), rangeSource: "standard", reason: "" };
        }
        return { ...f, unit, reason: std.reason === "ok" ? "" : std.reason };
      }
      return { ...f, unit };
    });
  };

  const editLimit = (field, v) => setForm(f => ({ ...f, [field]: v, rangeSource: "manual" }));

  const candidate = selected ? {
    marker_id: selected.id, marker_name: selected.name, subtitle: selected.subtitle,
    category: selected.category, subcategory: selected.subcategory, value: Number(form.value),
    unit: form.unit || selected.unit, printed_value: Number(form.value), printed_unit: form.unit || selected.unit,
    test_date: form.test_date, test_time: form.test_time || null, time_of_day: form.time_of_day || "not_specified", context_tag: form.context_tag || null,
    status, source: "MANUAL", laboratory_name: form.laboratory_name, notes: form.notes,
    lower_limit: limits.lower, upper_limit: limits.upper, reference_type: referenceTypeFor(limits.lower, limits.upper),
    reference_label: formatLimits(limits.lower, limits.upper), reference_range: formatLimits(limits.lower, limits.upper),
    full_reference_text: formatLimits(limits.lower, limits.upper), category_used: "",
    range_source: form.rangeSource === "standard" ? "standard" : "manual"
  } : null;

  const findDuplicate = async () => {
    if (!selected || !user?.id) return null;
    const existing = await api.entities.TestResult.filter({
      created_by_id: user.id, marker_id: selected.id, test_date: form.test_date
    }, "-created_date", 10);
    return duplicatePairs([candidate], existing)[0] || null;
  };

  const beginReview = async () => {
    if (!canSubmit || saving) return;
    setSaving(true);
    try {
      const existing = await findDuplicate();
      if (existing) setDuplicatePair(existing);
      else setReview(true);
    } catch (error) {
      toast({ title: error.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const saveNew = async () => {
    await api.entities.TestResult.create(candidate);
    requestInsightGeneration();
    toast({ title: t("manual.saved"), description: `${selected.name} ${t("manual.savedDesc")}` });
    navigate("/");
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const existing = await findDuplicate();
      if (existing) setDuplicatePair(existing);
      else await saveNew();
    } catch (error) {
      toast({ title: error.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const resolveManualDuplicate = async (side, draft = duplicatePair) => {
    if (!draft || duplicateBusy) return;
    setDuplicateBusy(true);
    try {
      if (side === "b") {
        setDuplicatePair(null);
        setReview(false);
        toast({ title: t("duplicate.resolved") });
        navigate("/");
        return;
      }
      await api.functions.invoke("removeDuplicateForReplacement", { deleteId: draft.b.id });
      setDuplicatePair(null);
      await saveNew();
    } catch (error) {
      toast({ title: error.message, variant: "destructive" });
    } finally {
      setDuplicateBusy(false);
    }
  };

  const keepBothManualResults = async (draft) => {
    if (duplicateBusy) return;
    setDuplicateBusy(true);
    try {
      await api.entities.TestResult.update(draft.b.id, {
        test_time: draft.b.test_time || null,
        time_of_day: draft.b.time_of_day || "not_specified"
      });
      setForm((current) => ({
        ...current,
        test_time: draft.a.test_time || null,
        time_of_day: draft.a.time_of_day || "not_specified"
      }));
      setDuplicatePair(null);
      setReview(true);
      toast({ title: t("duplicate.resolved") });
    } catch (error) {
      toast({ title: error.message, variant: "destructive" });
    } finally {
      setDuplicateBusy(false);
    }
  };

  const reasonText = {
    none: t("manual.noDefault"),
    gender: t("manual.needGender"),
    notApplicable: t("manual.notApplicable"),
    unit: selected ? fillText(t("manual.unitMismatch"), { unit: selected.unit, other: form.unit }) : ""
  }[form.reason];

  const sourceLabel = form.rangeSource === "standard" ? t("manual.standardRange") : t("manual.manualRange");
  const limitClass = "w-[84px] shrink-0 bg-white border rounded-lg px-2 py-1.5 text-xs text-center focus:outline-none focus:border-primary disabled:bg-slate-50 disabled:text-slate-300";

  return (
    <AppLayout>
      <TopBar showBack />
      <div className="px-4 pt-4 pb-6">
        {!review ? (
          <>
            <h1 className="text-2xl font-bold text-slate-900">{t("manual.title")}</h1>
            <p className="text-sm text-slate-400 mt-1">{t("manual.subtitle")}</p>

            <div className="mt-6 space-y-4">
              <div>
                <label className="text-sm font-medium text-slate-700">{t("manual.biomarker")}</label>
                <MarkerPicker markers={catalogue} value={form.markerId} onChange={pickMarker} placeholder={t("manual.selectMarker")} />
                {forms.length > 1 && (
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-[11px] font-medium text-slate-400">{t("scan.formAbsolute")} / {t("scan.formPercent")}</span>
                    <span className="ms-auto inline-flex rounded-full bg-slate-100 p-0.5">
                      {forms.map(m => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => pickMarker(m)}
                          className={`px-3 py-1 rounded-full text-[11px] font-semibold transition ${
                            m.id === form.markerId ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
                          }`}
                        >
                          {m.marker_form === "absolute" ? t("scan.formAbsolute") : t("scan.formPercent")}
                        </button>
                      ))}
                    </span>
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-slate-700">{t("manual.refRange")}</label>
                  {selected && hasLimit && (
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${form.rangeSource === "standard" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                      {sourceLabel}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 mt-1.5">
                  <input type="number" step="any" value={form.refLower} onChange={e => editLimit("refLower", e.target.value)} placeholder={selected ? "Min" : ""} disabled={!selected} aria-label={t("scan.lowerLimit")} className={`${limitClass} ${selected && !hasLimit ? "border-rose-300" : "border-slate-200"}`} />
                  <span className="text-slate-300 text-xs">–</span>
                  <input type="number" step="any" value={form.refUpper} onChange={e => editLimit("refUpper", e.target.value)} placeholder={selected ? "Max" : ""} disabled={!selected} aria-label={t("scan.upperLimit")} className={`${limitClass} ${selected && !hasLimit ? "border-rose-300" : "border-slate-200"}`} />
                  <span className="text-xs text-slate-500">{form.unit || ""}</span>
                </div>
                {selected && reasonText && <p className="text-[11px] text-amber-700 mt-1.5 leading-relaxed">{reasonText}</p>}
                {selected && !hasLimit && !reasonText && <p className="text-[11px] text-rose-500 mt-1.5">{t("manual.limitRequired")}</p>}
              </div>

              <div>
                <label className="text-sm font-medium text-slate-700">{t("manual.result")}</label>
                <div className="flex gap-2 mt-1.5">
                  <input
                    type="number" step="any"
                    value={form.value}
                    onChange={e => setForm({ ...form, value: e.target.value })}
                    placeholder={selected ? "0" : ""}
                    disabled={!selected}
                    className="flex-1 min-w-0 w-full bg-white border border-slate-200 rounded-xl px-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary disabled:bg-slate-50 disabled:text-slate-300"
                  />
                  <select
                    value={form.unit}
                    onChange={e => changeUnit(e.target.value)}
                    disabled={!selected}
                    aria-label={t("scan.unit")}
                    className="w-28 shrink-0 bg-white border border-slate-200 rounded-xl px-2 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary disabled:bg-slate-50 disabled:text-slate-300"
                  >
                    {selected && unitOptions(selected).map(u => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-sm font-medium text-slate-700">{t("manual.testDate")}</label>
                <input
                  type="date"
                  value={form.test_date}
                  onChange={e => setForm({ ...form, test_date: e.target.value })}
                  className="mt-1.5 w-full bg-white border border-slate-200 rounded-xl px-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div>
                <ResultTimeFields
                  result={{ ...form, marker_id: selected?.id, marker_name: selected?.name, name: selected?.name, name_ar: selected?.name_ar, category: selected?.category }}
                  onChange={(next) => setForm((current) => ({ ...current, test_time: next.test_time, time_of_day: next.time_of_day, context_tag: next.context_tag }))}
                />
              </div>

              <div>
                <label className="text-sm font-medium text-slate-700">{t("manual.laboratory")} <span className="text-slate-400 font-normal">{t("manual.optional")}</span></label>
                <input
                  type="text"
                  value={form.laboratory_name}
                  onChange={e => setForm({ ...form, laboratory_name: e.target.value })}
                  placeholder={t("manual.labPlaceholder")}
                  className="mt-1.5 w-full bg-white border border-slate-200 rounded-xl px-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <button
                onClick={beginReview}
                disabled={!canSubmit || saving}
                className="w-full py-3.5 rounded-xl bg-primary text-white font-semibold disabled:opacity-40"
              >
                {t("manual.review")}
              </button>
            </div>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-bold text-slate-900">{t("manual.reviewTitle")}</h1>
            <p className="text-sm text-slate-400 mt-1">{t("manual.confirmSub")}</p>

            <div className="mt-6 bg-white rounded-2xl p-5 space-y-4">
              <div className="text-center pb-4 border-b border-slate-50">
                <p className="text-lg font-bold text-slate-900">{selected.name}</p>
                <p className="text-xs text-slate-400">{selected.subtitle}</p>
                <CategoryBadge category={selected.category} subcategory={selected.subcategory} className="mt-1.5" />
              </div>
              <Row label={t("manual.result")} value={`${form.value} ${form.unit || selected.unit}`} />
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-slate-500">{t("manual.date")}</span>
                <ResultMeta result={candidate} className="justify-end text-sm font-medium text-slate-900" />
              </div>
              <Row label={t("manual.refRange")} value={`${formatLimits(limits.lower, limits.upper)} ${form.unit || selected.unit}`} />
              <Row label={t("manual.rangeSource")} value={sourceLabel} />
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-500">{t("manual.calcStatus")}</span>
                <StatusBadge status={status} />
              </div>
              {form.laboratory_name && <Row label={t("manual.laboratory")} value={form.laboratory_name} />}
            </div>

            <div className="flex gap-3 mt-6">
              <button onClick={() => setReview(false)} className="flex-1 py-3.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-semibold">
                {t("manual.edit")}
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex-1 py-3.5 rounded-xl bg-primary text-white font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Check className="w-5 h-5" /> {t("manual.confirmSave")}
              </button>
            </div>
          </>
        )}
      </div>
      <DuplicateResolutionDialog
        pair={duplicatePair}
        markerName={lang === "ar" ? selected?.name_ar || selected?.name : selected?.name}
        busy={duplicateBusy}
        onKeep={resolveManualDuplicate}
        onKeepBoth={keepBothManualResults}
        onCancel={() => setDuplicatePair(null)}
      />
    </AppLayout>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm text-slate-500">{label}</span>
      <span className="text-sm font-medium text-slate-900 text-end">{value}</span>
    </div>
  );
}
