// Reads a lab report (photo, scan or PDF) and returns the report header plus one
// row per test: value, unit, and a reference reduced to ONE or TWO limits
// (lower_limit / upper_limit taken from the favourable band only).
// Each test is mapped to a catalogue marker by name, alias and unit; tests the
// catalogue doesn't have are kept as "Other / Uncategorized", never invented.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { invokeLLM, type LlmAttachment } from "./ai.server";
import {
  OTHER_CATEGORY,
  buildMarkerIndex,
  catalogueMarkers,
  matchMarker,
  nameKey,
  standardLimitsForUnit,
} from "@/lib/catalogue";
import { formatLimits } from "@/lib/referenceRange";

const BUCKET = "lab-reports";

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export async function extractFromReport(
  supabase: SupabaseClient<Database>,
  userId: string,
  fileUri: string,
) {
  const path = fileUri.startsWith(`${BUCKET}/`) ? fileUri.slice(BUCKET.length + 1) : fileUri;
  if (!path.startsWith(`${userId}/`)) throw new Error("This file does not belong to your account.");

  const { data: blob, error: dlError } = await supabase.storage.from(BUCKET).download(path);
  if (dlError || !blob) throw new Error("Could not read the uploaded report.");
  const mime = blob.type || "application/octet-stream";
  const dataUrl = `data:${mime};base64,${toBase64(new Uint8Array(await blob.arrayBuffer()))}`;
  const filename = path.split("/").pop() || "report";
  const attachment: LlmAttachment = mime.startsWith("image/")
    ? { kind: "image", dataUrl }
    : { kind: "file", dataUrl, filename };

  const [{ data: markerRows, error: markerError }, { data: profile }] = await Promise.all([
    supabase.from("markers").select("*"),
    supabase.from("profiles").select("gender").eq("id", userId).maybeSingle(),
  ]);
  if (markerError) throw new Error(markerError.message);
  const catalogue: any[] = catalogueMarkers(markerRows ?? []);
  const index = buildMarkerIndex(catalogue);
  const gender = profile?.gender || null;
  const catalogueLines = catalogue
    .map((m: any) => `- ${m.name} | ${[m.name_ar, ...(m.aliases || []).slice(0, 8)].filter(Boolean).join(", ")} | ${m.unit}`)
    .join("\n");

    const prompt = `You are a medical lab report parser. Carefully examine the attached lab report (photo, scan or PDF).

HANDWRITING: The report may be a photo of a sheet with handwritten values. Read handwritten digits and Arabic or English handwriting character by character. Only set "uncertain": true when you are genuinely unsure about a value, a decimal point or a digit.

Extract EVERY test result printed on the report that has a numeric value - do not skip any row. Calculated indices (e.g. HOMA-IR) and percentages count as tests.

BIOMARKER CATALOGUE (canonical name | common aliases incl. Arabic | catalogue unit):
${catalogueLines}

MAPPING: map each test to ONE canonical catalogue name using the printed name, its abbreviations, spelling variants, Arabic names and the unit.
- If it matches, set matched_marker_name to that exact canonical name.
- If no catalogue entry is the same test, set matched_marker_name to null. Do NOT force a match and never invent a catalogue name (e.g. random glucose is not "Fasting Glucose" unless the report says fasting).

REPORT HEADER (applies to the whole report, return once):
- report_date: the report / collection date printed on the report, as YYYY-MM-DD ("Date", "Report date", "تاريخ التقرير"). Complete a partial date when the year is obvious. null if not visible.
- patient_name: the patient's full name exactly as printed. Never the doctor's or the laboratory's name. null if not visible.
- laboratory_name: the laboratory / hospital name if visible, else null.

REFERENCE LIMITS — every result must end up with AT MOST ONE lower_limit and ONE upper_limit. Never return a list of bands as the reference. Recognise these shapes:
A) MAX ONLY, e.g. "Max 200", "up to 5", "< 5", "أقل من 200"  ->  upper_limit = 200, lower_limit = null, reference_type = "max"
B) MIN ONLY, e.g. "Min 12", "> 12", "at least 12", "أكثر من 12"  ->  lower_limit = 12, upper_limit = null, reference_type = "min"
C) RANGE, e.g. "12 - 16", "70–99"  ->  lower_limit = 12, upper_limit = 16, reference_type = "range"
D) CATEGORIZED (several labelled bands). Take ONLY the favourable band and derive the limits from it, reference_type = "categorized":
   - "<20 Deficient, 20-30 Insufficient, 30-100 Sufficient" -> favourable = Sufficient -> lower_limit 30, upper_limit 100
   - "<200 Normal, 200-240 Borderline risk, >240 High risk" -> favourable = Normal -> upper_limit 200, lower_limit null
   - ">=60 Low risk, <40 High risk" -> favourable = Low risk -> lower_limit 60, upper_limit null
   "Normal", "Sufficient", "Optimal", "Desirable", "Acceptable", "Negative" and equivalents are the favourable category. If the report's own healthy category is named differently, pick the band the report describes as normal / healthy / low risk.

OPERATORS: "< 200", "≤ 200", "up to 200", "less than 200" -> the upper limit IS 200. "> 12", "≥ 12", "at least 12" -> the lower limit IS 12. Boundaries are inclusive.

If you cannot tell which band is favourable, or no reference is printed for a test: return lower_limit = null, upper_limit = null, reference_uncertain = true. NEVER invent limits that are not on the report.

For each matching result also return:
- marker_name: the test name exactly as printed
- matched_marker_name: the exact canonical catalogue name, or null when the test is not in the catalogue
- value: the numeric result value
- unit: the measurement unit (e.g. "mg/dL", "%", "ng/mL"). If the report prints no unit: use "index" for calculated indices, ratios and scores (e.g. HOMA-IR), otherwise the standard unit for that test. Never leave it empty.
- reference_label: short display text for the chosen band, e.g. "Normal <200" or "Sufficient 30-100". Empty string when there are no limits.
- category_used: the favourable category name that was selected (e.g. "Normal", "Sufficient"), or "" when the report prints no category labels.
- full_reference_text: the complete reference text exactly as printed (all bands), e.g. "Normal <200, Borderline risk 200-240, High risk >240". Note only - never used in calculations.
- reference_categories: every labelled band found for this test, ordered from lowest to highest, each as {label, min, max} with numeric bounds or null. Use one entry per band (for a plain range return a single entry labelled with its printed label or "Normal"). This lets the user pick a different band.
- reference_uncertain: true only when the favourable band or its bounds are unclear.
- uncertain: true only when the printed VALUE itself is doubtful (handwriting, smudge).
- test_date: the collection date for THIS row in YYYY-MM-DD when printed per row, otherwise null
- laboratory_name: the lab name for this row if visible, otherwise null

Include every row that has a clear numeric value. Ignore headers, patient info, doctor signatures and free text that is not a test result.`;

    const result: any = await invokeLLM({
      prompt,
      schemaName: "lab_report",
      attachments: [attachment],
      response_json_schema: {
        type: 'object',
        properties: {
          report_date: { type: ['string', 'null'] },
          patient_name: { type: ['string', 'null'] },
          laboratory_name: { type: ['string', 'null'] },
          results: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                marker_name: { type: 'string' },
                matched_marker_name: { type: ['string', 'null'] },
                value: { type: 'number' },
                unit: { type: 'string' },
                lower_limit: { type: ['number', 'null'] },
                upper_limit: { type: ['number', 'null'] },
                reference_type: { type: ['string', 'null'] },
                reference_label: { type: ['string', 'null'] },
                category_used: { type: ['string', 'null'] },
                full_reference_text: { type: ['string', 'null'] },
                reference_categories: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      label: { type: 'string' },
                      min: { type: ['number', 'null'] },
                      max: { type: ['number', 'null'] }
                    },
                    required: ['label']
                  }
                },
                reference_uncertain: { type: 'boolean' },
                uncertain: { type: 'boolean' },
                test_date: { type: ['string', 'null'] },
                laboratory_name: { type: ['string', 'null'] }
              },
              required: ['marker_name', 'value']
            }
          }
        }
      }
    });

    const num = (v: any) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
    const text = (v: any) => (typeof v === 'string' ? v.trim() : '');

    const cleanCategories = (list: any) =>
      (Array.isArray(list) ? list : [])
        .map((c: any) => ({ label: text(c?.label), min: num(c?.min), max: num(c?.max) }))
        .filter((c: any) => c.label || c.min != null || c.max != null)
        .sort((a: any, b: any) => (a.min ?? -Infinity) - (b.min ?? -Infinity));

    const seen = new Set<string>();
    const enriched = (result?.results || [])
      .filter((r: any) => num(r?.value) != null && text(r?.marker_name))
      .map((r: any) => {
        const byCanonical = r.matched_marker_name
          ? catalogue.find((m: any) => nameKey(m.name) === nameKey(r.matched_marker_name))
          : null;
        const known: any = byCanonical || matchMarker(r.marker_name, index);
        const unit = text(r.unit) || known?.unit || '';
        let lower = num(r.lower_limit);
        let upper = num(r.upper_limit);
        let rangeSource = 'report';
        let referenceLabel = text(r.reference_label);
        let referenceUncertain = lower == null && upper == null ? true : !!r.reference_uncertain;
        let unitMismatch = false;
        // No range printed: fall back to the catalogue's standard range, only in the catalogue unit.
        if (known && lower == null && upper == null) {
          const std: any = standardLimitsForUnit(known, gender, unit);
          if (std.reason === 'ok') {
            lower = std.lower;
            upper = std.upper;
            rangeSource = 'standard';
            referenceLabel = formatLimits(lower, upper);
            referenceUncertain = false;
          } else if (std.reason === 'unit') {
            unitMismatch = true;
          }
        }
        const referenceType =
          lower != null && upper != null ? 'range' : upper != null ? 'max' : lower != null ? 'min' : '';
        return {
          marker_name: r.marker_name,
          matched_marker_name: known ? known.name : text(r.marker_name),
          marker_id: known ? known.id : null,
          is_uncategorized: !known,
          category: known ? known.category : OTHER_CATEGORY,
          subcategory: known ? known.subcategory : null,
          subtitle: known ? known.subtitle : null,
          catalogue_unit: known ? known.unit : null,
          unit_mismatch: unitMismatch,
          value: num(r.value),
          unit,
          lower_limit: lower,
          upper_limit: upper,
          reference_type: referenceType,
          reference_label: referenceLabel,
          category_used: rangeSource === 'report' ? text(r.category_used) : '',
          full_reference_text: text(r.full_reference_text),
          reference_categories: rangeSource === 'report' ? cleanCategories(r.reference_categories) : [],
          reference_uncertain: referenceUncertain,
          uncertain: !!r.uncertain,
          test_date: r.test_date || null,
          laboratory_name: text(r.laboratory_name) || null,
          range_source: rangeSource,
        };
      })
      // The same test printed twice (e.g. two units) is kept once.
      .filter((r: any) => {
        const key = r.marker_id || `other:${nameKey(r.matched_marker_name)}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((a: any, b: any) => new Date(a.test_date || 0).getTime() - new Date(b.test_date || 0).getTime());

    const rowDate = enriched.find((r: any) => r.test_date)?.test_date || null;
    const reportDate = /^\d{4}-\d{2}-\d{2}$/.test(result?.report_date || '') ? result.report_date : rowDate;

    return {
      report: {
        report_date: reportDate,
        patient_name: result?.patient_name || null,
        laboratory_name: result?.laboratory_name || null
      },
      results: enriched
    };
}
