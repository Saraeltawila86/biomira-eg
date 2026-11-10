import { useEffect, useState } from "react";
import { useNavigate } from "@/lib/router";
import { Check } from "lucide-react";
import { api } from "@/api/client";
import AppLayout from "@/components/instahealth/AppLayout";
import TopBar from "@/components/instahealth/TopBar";
import StatusBadge from "@/components/instahealth/StatusBadge";
import { MARKER_UNIT_OPTIONS } from "@/lib/healthUtils";
import { calculateStatusFromLimits, formatLimits, referenceTypeFor } from "@/lib/referenceRange";
import { useToast } from "@/components/ui/use-toast";
import { useI18n } from "@/lib/i18n";
import { requestInsightGeneration } from "@/lib/insightRunner";

export default function ManualEntry() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t, formatDate } = useI18n();
  const [markers, setMarkers] = useState([]);
  const [form, setForm] = useState({ markerId: "", value: "", unit: "", test_date: new Date().toISOString().slice(0, 10), laboratory_name: "", notes: "", refLower: "", refUpper: "" });
  const [review, setReview] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.entities.Marker.list("display_order", 50).then(setMarkers);
  }, []);

  const selected = markers.find(m => m.id === form.markerId);
  const limits = {
    lower: form.refLower === "" ? null : Number(form.refLower),
    upper: form.refUpper === "" ? null : Number(form.refUpper)
  };
  const status = selected && form.value !== ""
    ? calculateStatusFromLimits(Number(form.value), limits.lower, limits.upper)
    : null;

  const canSubmit = form.markerId && form.value !== "" && form.test_date;

  const handleReview = () => {
    if (!canSubmit) return;
    setReview(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const label = formatLimits(limits.lower, limits.upper);
      await api.entities.TestResult.create({
        marker_id: selected.id,
        marker_name: selected.name,
        subtitle: selected.subtitle,
        category: selected.category,
        value: Number(form.value),
        unit: form.unit || selected.unit,
        test_date: form.test_date,
        status,
        source: "MANUAL",
        laboratory_name: form.laboratory_name,
        notes: form.notes,
        lower_limit: limits.lower,
        upper_limit: limits.upper,
        reference_type: referenceTypeFor(limits.lower, limits.upper),
        reference_label: label,
        reference_range: label,
        full_reference_text: label,
        category_used: "",
        range_source: "manual"
      });
      // New data saved: refresh the AI insights once, in the background.
      requestInsightGeneration();
      toast({ title: t("manual.saved"), description: `${selected.name} ${t("manual.savedDesc")}` });
      navigate("/");
    } finally {
      setSaving(false);
    }
  };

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
                <select
                  value={form.markerId}
                  onChange={e => { const m = markers.find(m => m.id === e.target.value); const unitOpts = m ? (MARKER_UNIT_OPTIONS[m.name] || [m.unit]) : []; setForm({ ...form, markerId: e.target.value, refLower: m?.optimal_lower?.toString() || "", refUpper: m?.optimal_upper?.toString() || "", unit: unitOpts[0] || "" }); }}
                  className="mt-1.5 w-full bg-white border border-slate-200 rounded-xl px-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="">{t("manual.selectMarker")}</option>
                  {markers.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              </div>

              <div>
                <label className="text-sm font-medium text-slate-700">{t("manual.refRange")}</label>
                <div className="flex items-center gap-2 mt-1.5">
                  <input type="number" step="any" value={form.refLower} onChange={e => setForm({ ...form, refLower: e.target.value })} placeholder={selected ? "Min" : ""} disabled={!selected} className="w-[84px] shrink-0 bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-center focus:outline-none focus:border-primary disabled:bg-slate-50 disabled:text-slate-300" />
                  <span className="text-slate-300 text-xs">–</span>
                  <input type="number" step="any" value={form.refUpper} onChange={e => setForm({ ...form, refUpper: e.target.value })} placeholder={selected ? "Max" : ""} disabled={!selected} className="w-[84px] shrink-0 bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-center focus:outline-none focus:border-primary disabled:bg-slate-50 disabled:text-slate-300" />
                  <span className="text-xs text-slate-500">{form.unit || ""}</span>
                </div>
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
                    onChange={e => setForm({ ...form, unit: e.target.value })}
                    disabled={!selected}
                    className="w-24 shrink-0 bg-white border border-slate-200 rounded-xl px-2 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary disabled:bg-slate-50 disabled:text-slate-300"
                  >
                    {selected && (MARKER_UNIT_OPTIONS[selected.name] || [selected.unit]).map(u => (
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
                onClick={handleReview}
                disabled={!canSubmit}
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
              </div>
              <Row label={t("manual.result")} value={`${form.value} ${form.unit || selected.unit}`} />
              <Row label={t("manual.date")} value={formatDate(form.test_date, { month: "short", day: "numeric", year: "numeric" })} />
              <Row label={t("manual.refRange")} value={`${formatLimits(limits.lower, limits.upper)} ${form.unit || selected.unit}`} />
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
    </AppLayout>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-slate-500">{label}</span>
      <span className="text-sm font-medium text-slate-900">{value}</span>
    </div>
  );
}