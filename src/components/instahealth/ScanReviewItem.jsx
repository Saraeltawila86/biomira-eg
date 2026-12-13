import { Trash2, AlertTriangle, ChevronDown } from "lucide-react";
import StatusBadge from "./StatusBadge";
import MarkerIcon from "./MarkerIcon";
import CategoryBadge from "./CategoryBadge";
import { CATEGORY_TREE, OTHER_CATEGORY, categoryInfo, categoryLabel, subcategoryLabel } from "@/lib/catalogue";
import { calculateStatusFromLimits } from "@/lib/referenceRange";
import { useI18n } from "@/lib/i18n";
import { fillText } from "@/lib/i18nCatalogue";
import ResultTimeFields from "@/components/ResultTimeFields";

const numOrNull = (v) => (v === "" || v == null || !isFinite(Number(v)) ? null : Number(v));

const fieldClass = (invalid) =>
  `w-full px-3 py-2 rounded-xl border text-sm focus:outline-none focus:border-primary ${
    invalid ? "border-rose-400 bg-rose-50" : "border-slate-200"
  }`;

const tinyClass = (invalid) =>
  `w-20 px-2 py-1.5 rounded-lg border text-xs text-center focus:outline-none focus:border-primary ${
    invalid ? "border-rose-400 bg-rose-50" : "border-slate-200"
  }`;

// Review one extracted marker: value, the two limits, and the reference the
// limits came from. The status preview is recalculated on every edit.
export default function ScanReviewItem({ result, errors = {}, onChange, onRemove }) {
  const { t, lang } = useI18n();
  const status = calculateStatusFromLimits(result.value, result.lower_limit, result.upper_limit);
  const categories = Array.isArray(result.reference_categories) ? result.reference_categories : [];
  const update = (field, value) => onChange({ ...result, [field]: value });
  // Editing a limit that came from the standard range makes it a manual one.
  const updateLimit = (field, value) =>
    onChange({ ...result, [field]: value, range_source: result.range_source === "standard" ? "manual" : result.range_source });
  const uncategorized = !result.marker_id;
  const subOptions = uncategorized && result.category !== OTHER_CATEGORY ? categoryInfo(result.category).subcategories : [];

  // Picking another printed band re-derives the two limits from it.
  const pickCategory = (label) => {
    const picked = categories.find((c) => c.label === label);
    if (!picked) return;
    onChange({
      ...result,
      category_used: picked.label,
      reference_label: picked.label,
      lower_limit: picked.min ?? null,
      upper_limit: picked.max ?? null,
      reference_uncertain: false
    });
  };

  // The value printed on the report belongs to one form of the cell type; this
  // moves the row to the other form and asks the member to check the limits.
  const switchForm = () => {
    const sib = result.sibling;
    if (!sib) return;
    onChange({
      ...result,
      marker_id: sib.id,
      matched_marker_name: sib.name,
      marker_form: sib.form,
      catalogue_unit: sib.unit,
      sibling: { id: result.marker_id, name: result.matched_marker_name, unit: result.catalogue_unit, form: result.marker_form },
      reference_uncertain: true,
      form_uncertain: false,
      range_source: result.range_source === "standard" ? "manual" : result.range_source
    });
  };

  // "Upper limit 200" / "Lower limit 30, Upper limit 100" for the grey note.
  const limitWords = [];
  if (numOrNull(result.lower_limit) != null) limitWords.push(`${t("scan.lowerLimit")} ${result.lower_limit}`);
  if (numOrNull(result.upper_limit) != null) limitWords.push(`${t("scan.upperLimit")} ${result.upper_limit}`);
  // Rows using the standard range had nothing printed on the report.
  const printed = result.range_source === "standard" ? "" : result.full_reference_text || result.reference_label || "";

  return (
    <div className="bg-white rounded-2xl p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <MarkerIcon category={result.category} subcategory={result.subcategory} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <p className="font-semibold text-slate-900 truncate" dir="auto">{result.matched_marker_name || result.marker_name}</p>
            {(result.marker_form === "absolute" || result.marker_form === "percent") && (
              <span className="shrink-0 rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold text-slate-500">
                {result.marker_form === "absolute" ? t("scan.formAbsolute") : t("scan.formPercent")}
              </span>
            )}
            <button onClick={onRemove} className="text-slate-300 hover:text-rose-500 shrink-0" aria-label={t("scan.removeTier")}>
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
          {result.matched_marker_name && result.marker_name && result.matched_marker_name !== result.marker_name && (
            <p className="text-[11px] text-slate-400 truncate" dir="auto">{result.marker_name}</p>
          )}
          <CategoryBadge category={result.category} subcategory={result.subcategory} className="mt-1" />
        </div>
      </div>

      {uncategorized && (
        <div className="mt-3 rounded-xl border border-dashed border-slate-200 p-2.5">
          <p className="text-[11px] font-semibold text-slate-600">{t("scan.assignTitle")}</p>
          <p className="text-[10px] text-slate-400">{t("scan.assignHint")}</p>
          <div className="grid grid-cols-2 gap-2 mt-2">
            <label className="block">
              <span className="text-[10px] font-medium text-slate-400">{t("scan.chooseCategory")}</span>
              <select
                value={result.category || OTHER_CATEGORY}
                onChange={(e) => onChange({ ...result, category: e.target.value, subcategory: null })}
                className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs text-category-label bg-white focus:outline-none focus:border-primary"
              >
                {CATEGORY_TREE.map((c) => (
                  <option key={c.key} value={c.key}>{categoryLabel(c.key, lang)}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-[10px] font-medium text-slate-400">{t("scan.chooseSubcategory")}</span>
              <select
                value={result.subcategory || ""}
                onChange={(e) => update("subcategory", e.target.value || null)}
                disabled={!subOptions.length}
                className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs text-category-label bg-white focus:outline-none focus:border-primary disabled:bg-slate-50 disabled:text-slate-300"
              >
                <option value="">{t("scan.noSubcategory")}</option>
                {subOptions.map((sub) => (
                  <option key={sub.key} value={sub.key}>{subcategoryLabel(result.category, sub.key, lang)}</option>
                ))}
              </select>
            </label>
          </div>
        </div>
      )}

      {result.uncertain && (
        <button
          onClick={() => onChange({ ...result, uncertain: false })}
          className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-700"
        >
          <AlertTriangle className="w-3 h-3" />
          {t("scan.uncertain")}
          <span className="font-normal text-amber-600/80">· {t("scan.tapToConfirm")}</span>
        </button>
      )}

      <div className="grid grid-cols-2 gap-3 mt-3">
        <label className="block">
          <span className="text-[11px] font-medium text-slate-400">{t("scan.value")}</span>
          <input
            type="number"
            step="any"
            value={result.value ?? ""}
            onChange={(e) => update("value", e.target.value)}
            className={`mt-1 ${fieldClass(!!errors.value)}`}
          />
          {errors.value && <span className="text-[10px] text-rose-500">{t(errors.value)}</span>}
        </label>
        <label className="block">
          <span className="text-[11px] font-medium text-slate-400">{t("scan.unit")}</span>
          <input
            type="text"
            value={result.unit || ""}
            onChange={(e) => update("unit", e.target.value)}
            className={`mt-1 ${fieldClass(!!errors.unit)}`}
          />
          {errors.unit && <span className="text-[10px] text-rose-500">{t(errors.unit)}</span>}
        </label>
      </div>

      <div className="mt-3">
        <ResultTimeFields result={result} onChange={onChange} />
      </div>

      <div className="flex items-center gap-2 mt-3">
        <label className="block">
          <span className="text-[11px] font-medium text-slate-400">{t("scan.lowerLimit")}</span>
          <input
            type="number"
            step="any"
            value={result.lower_limit ?? ""}
            onChange={(e) => updateLimit("lower_limit", numOrNull(e.target.value))}
            placeholder={t("scan.noLimit")}
            className={`mt-1 ${tinyClass(!!errors.ref)}`}
          />
        </label>
        <label className="block">
          <span className="text-[11px] font-medium text-slate-400">{t("scan.upperLimit")}</span>
          <input
            type="number"
            step="any"
            value={result.upper_limit ?? ""}
            onChange={(e) => updateLimit("upper_limit", numOrNull(e.target.value))}
            placeholder={t("scan.noLimit")}
            className={`mt-1 ${tinyClass(!!errors.ref)}`}
          />
        </label>

        {categories.length > 1 ? (
          <label className="relative ms-auto self-end">
            <span className="sr-only">{t("scan.category")}</span>
            <select
              value={result.category_used || ""}
              onChange={(e) => pickCategory(e.target.value)}
              className="appearance-none rounded-full bg-emerald-50 ps-3 pe-7 py-1.5 text-[11px] font-semibold text-emerald-700 focus:outline-none"
            >
              {!result.category_used && <option value="">{t("scan.pickCategory")}</option>}
              {categories.map((c) => (
                <option key={c.label || `${c.min}-${c.max}`} value={c.label}>
                  {c.label}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3 h-3 text-emerald-600 absolute end-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </label>
        ) : (
          result.category_used && (
            <span className="ms-auto self-end rounded-full bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700">
              {result.category_used}
            </span>
          )
        )}
      </div>

      {errors.ref && <p className="text-[10px] text-rose-500 mt-1">{t(errors.ref)}</p>}

      <div className="mt-2 rounded-lg bg-slate-50 px-2.5 py-2">
        {result.range_source === "standard" && (
          <p className="text-[10px] font-semibold text-emerald-700">{t("scan.standardFallback")}</p>
        )}
        {result.unit_mismatch && result.catalogue_unit && (
          <p className="text-[10px] font-semibold text-amber-700">{fillText(t("scan.unitDiffers"), { unit: result.catalogue_unit })}</p>
        )}
        {result.unit_unknown && (
          <p className="text-[10px] font-semibold text-amber-700">{t("scan.unitUnknown")}</p>
        )}
        {result.unit_note && (
          <p className="text-[10px] font-semibold text-sky-700">
            {fillText(t("scan.converted"), { value: result.printed_value ?? result.value, unit: result.printed_unit || "" })}
          </p>
        )}
        {!result.unit_note && result.printed_unit && result.printed_unit !== result.unit && (
          <p className="text-[10px] text-slate-500">
            {fillText(t("scan.asPrinted"), { value: result.printed_value ?? result.value, unit: result.printed_unit })}
          </p>
        )}
        {(result.sibling || result.form_uncertain) && (
          <div className="mt-1.5 flex items-center gap-2 flex-wrap">
            {result.form_uncertain && (
              <span className="text-[10px] font-semibold text-amber-700">{t("scan.verifyForm")}</span>
            )}
            <span className="ms-auto inline-flex rounded-full bg-slate-100 p-0.5">
              {[
                { form: "absolute", label: t("scan.formAbsolute") },
                { form: "percent", label: t("scan.formPercent") }
              ].map((o) => (
                <button
                  key={o.form}
                  type="button"
                  onClick={() => o.form !== result.marker_form && switchForm()}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-semibold transition ${
                    result.marker_form === o.form ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </span>
          </div>
        )}
        {printed && (
          <p className="text-[10px] leading-relaxed text-slate-500" dir="auto">
            <span className="font-semibold text-slate-500">{t("scan.reportSays")}</span> {printed}
            {limitWords.length > 0 && (
              <>
                {" → "}
                {t("scan.using")} <span className="font-semibold">{result.category_used || t("scan.range")}</span> (
                {limitWords.join(", ")})
              </>
            )}
          </p>
        )}
        {result.reference_uncertain ? (
          <button
            onClick={() => onChange({ ...result, reference_uncertain: false })}
            className="mt-1 inline-flex items-center gap-1 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800"
          >
            <AlertTriangle className="w-3 h-3" /> {t("scan.verifyReference")}
            <span className="font-normal">· {t("scan.tapToConfirm")}</span>
          </button>
        ) : null}
      </div>

      <div className="flex items-center justify-end gap-2 mt-2">
        <span className="text-[10px] text-slate-400">{t("scan.liveStatus")}</span>
        <StatusBadge status={status} />
      </div>
    </div>
  );
}