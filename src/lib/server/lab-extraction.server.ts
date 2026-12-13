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
  buildFamilyIndex,
  buildMarkerIndex,
  catalogueMarkers,
  convertToCatalogueUnit,
  matchMarker,
  nameKey,
  standardLimitsForUnit,
  unitIsCellCount,
  unitIsPercent,
  unitsMatch,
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

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

export function sniffMime(b: Uint8Array): string | null {
  const at = (i: number, ...v: number[]) => v.every((x, k) => b[i + k] === x);
  if (at(0, 0x25, 0x50, 0x44, 0x46)) return "application/pdf";
  if (at(0, 0xff, 0xd8, 0xff)) return "image/jpeg";
  if (at(0, 0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return "image/webp";
  if (at(4, 0x66, 0x74, 0x79, 0x70)) {
    const brand = String.fromCharCode(b[8] ?? 0, b[9] ?? 0, b[10] ?? 0, b[11] ?? 0);
    if (["heic", "heix", "hevc", "mif1", "msf1", "heif"].includes(brand)) return "image/heic";
  }
  return null;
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
  const bytes = new Uint8Array(await blob.arrayBuffer());
  if (bytes.length > MAX_UPLOAD_BYTES) throw new Error("This file is too large.");
  // Check the real file type from its first bytes, not the name or browser label.
  const mime = sniffMime(bytes);
  if (!mime) throw new Error("Only PDF, JPG, PNG, WebP or HEIC reports can be read.");
  const dataUrl = `data:${mime};base64,${toBase64(bytes)}`;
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

WHITE CELL DIFFERENTIAL — a report often prints the same cell type TWICE: once as an ABSOLUTE COUNT (e.g. "Neutrophils 4.38 x10^9/L", under a heading like "Absolute Values") and once as a PERCENTAGE (e.g. "Neutrophils 62 %", under a heading like "Percent Values").
- Extract BOTH rows, each with its own unit and its own printed reference range.
- Return "form": "absolute" for a count per litre (x10^9/L, x10^3/uL, /cmm, /mm3, cells/uL) and "form": "percent" for a percentage (%).
- Return "column_heading": the heading or column the value came from, exactly as printed ("Absolute Values", "Percent Values"), or "" when there is none.
- NEVER calculate one form from the other. If the report prints only one of them, return only that one.
- If you cannot tell which form a value is, still return it and set "uncertain": true.
- The cell types are Neutrophils, Lymphocytes, Monocytes, Eosinophils and Basophils; the catalogue name carries the form, e.g. "Neutrophils (Absolute)" and "Neutrophils (%)". Match the form you actually found.

LAB FLAGS AND COMMENTS:
- Arrows, "H"/"L", "high"/"low", bold or coloured text and anything else the laboratory uses to flag a result are NOT values and NOT reference limits. Ignore them completely.
- If the report has a comment / interpretation / note section written by the laboratory, return it once as "lab_comment", exactly as printed. Otherwise null.

REPORT HEADER (applies to the whole report, return once):
- report_date: the report / collection date printed on the report, as YYYY-MM-DD ("Date", "Report date", "تاريخ التقرير"). Complete a partial date when the year is obvious. null if not visible.
- collection_time: the sample COLLECTION time only, in 24-hour HH:MM format (for example "Collected 26-10-2026 12:11" -> "12:11"). Never use printed, registered, received, verified or authenticated times. null when no collection time is visible. Never invent or estimate a time.
- patient_name: the user's full name exactly as printed. Never the doctor's or the laboratory's name. null if not visible.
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
- reference_unit: the unit the reference band is printed in, exactly as printed (e.g. "x10^9/L", "mg/dL"). Use "" when the reference prints no unit or is printed in the same unit as the value.
- reference_categories: every labelled band found for this test, ordered from lowest to highest, each as {label, min, max} with numeric bounds or null. Use one entry per band (for a plain range return a single entry labelled with its printed label or "Normal"). This lets the user pick a different band.
- reference_uncertain: true only when the favourable band or its bounds are unclear.
- uncertain: true only when the printed VALUE itself is doubtful (handwriting, smudge).
- test_date: the collection date for THIS row in YYYY-MM-DD when printed per row, otherwise null
- test_time: the collection time for THIS row in 24-hour HH:MM when printed per row, otherwise null. Never use printed, registered, received, verified or authenticated times.
- laboratory_name: the lab name for this row if visible, otherwise null

Include every row that has a clear numeric value. Ignore headers, user info, doctor signatures and free text that is not a test result.`;

    const result: any = await invokeLLM({
      prompt,
      schemaName: "lab_report",
      attachments: [attachment],
      response_json_schema: {
        type: 'object',
        properties: {
          report_date: { type: ['string', 'null'] },
          collection_time: { type: ['string', 'null'] },
          patient_name: { type: ['string', 'null'] },
          laboratory_name: { type: ['string', 'null'] },
          lab_comment: { type: ['string', 'null'] },
          results: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                marker_name: { type: 'string' },
                matched_marker_name: { type: ['string', 'null'] },
                form: { type: ['string', 'null'] },
                column_heading: { type: ['string', 'null'] },
                value: { type: 'number' },
                unit: { type: 'string' },
                lower_limit: { type: ['number', 'null'] },
                upper_limit: { type: ['number', 'null'] },
                reference_type: { type: ['string', 'null'] },
                reference_label: { type: ['string', 'null'] },
                reference_unit: { type: ['string', 'null'] },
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
                test_time: { type: ['string', 'null'] },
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
    const cleanTime = (v: any) => {
      const value = text(v);
      return /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(value) ? value : null;
    };

    const cleanCategories = (list: any) =>
      (Array.isArray(list) ? list : [])
        .map((c: any) => ({ label: text(c?.label), min: num(c?.min), max: num(c?.max) }))
        .filter((c: any) => c.label || c.min != null || c.max != null)
        .sort((a: any, b: any) => (a.min ?? -Infinity) - (b.min ?? -Infinity));

    const families = buildFamilyIndex(catalogue);
    const labComment = text(result?.lab_comment) || null;
    // The other form of a family, so the review screen can offer the switch.
    const otherForm = (marker: any, family: any) => {
      const other =
        marker?.marker_form === "absolute" ? family.percent : marker?.marker_form === "percent" ? family.absolute : null;
      return other ? { id: other.id, name: other.name, unit: other.unit, form: other.marker_form } : null;
    };

    const enriched = (result?.results || [])
      .filter((r: any) => num(r?.value) != null && text(r?.marker_name))
      .map((r: any) => {
        const byCanonical = r.matched_marker_name
          ? catalogue.find((m: any) => nameKey(m.name) === nameKey(r.matched_marker_name))
          : null;
        let known: any = byCanonical || matchMarker(r.marker_name, index);
        const printedUnit = text(r.unit);
        const columnHeading = text(r.column_heading);
        const formHint = text(r.form).toLowerCase();
        let unit = printedUnit || known?.unit || "";
        let value = num(r.value);

        // A cell type printed twice: keep the family member this value belongs to.
        let formUncertain = false;
        const family = known?.family_key ? families.get(known.family_key) : null;
        if (family && (family.absolute || family.percent)) {
          const heading = `${columnHeading} ${r.marker_name}`.toLowerCase();
          const wantsPercent = unitIsPercent(unit) || formHint === "percent" || /percent|نسبة/.test(heading);
          const wantsAbsolute = unitIsCellCount(unit) || formHint === "absolute" || /absolute|مطلق/.test(heading);
          if (wantsPercent && family.percent) known = family.percent;
          else if (wantsAbsolute && family.absolute) known = family.absolute;
          else if (family.absolute && family.percent) formUncertain = true;
        }

        // The printed unit becomes the catalogue unit when the two are the same
        // measurement; the printed value and unit are kept for display.
        const catalogueUnit = known?.unit || "";
        const converted = known ? convertToCatalogueUnit(value, unit, catalogueUnit) : null;
        let printedValue = value;
        let printedUnitOut = unit;
        let unitNote = "";
        let unitUnknown = false;
        if (converted && converted.unit) {
          printedValue = converted.printedValue;
          printedUnitOut = converted.printedUnit;
          if (converted.factor !== 1) {
            value = converted.value;
            unitNote = `${converted.printedValue} ${converted.printedUnit} = ${converted.value} ${converted.unit}`;
          }
          unit = converted.unit;
        } else if (known && catalogueUnit && !unitsMatch(unit, catalogueUnit)) {
          // A unit the app doesn't know: nothing is converted, nothing is assumed.
          unitUnknown = true;
        }

        let lower = num(r.lower_limit);
        let upper = num(r.upper_limit);
        let rangeSource = 'report';
        let referenceLabel = text(r.reference_label);
        let referenceUncertain = lower == null && upper == null ? true : !!r.reference_uncertain;
        let unitMismatch = false;
        // A printed range moves with the same factor as the value, but only when
        // the band is printed in the same unit as the value. A band printed in
        // the catalogue's own unit (e.g. "2.0 - 7.0 x10^9/L" beside a value
        // printed as "4380 /cmm") is already in the unit being compared to.
        const factor = converted && converted.factor !== 1 ? converted.factor : 1;
        const refUnit = text(r.reference_unit);
        const refSharesPrintedUnit = !refUnit || unitsMatch(refUnit, printedUnit);
        if (factor !== 1 && refSharesPrintedUnit) {
          if (lower != null) lower = Number((lower * factor).toPrecision(12));
          if (upper != null) upper = Number((upper * factor).toPrecision(12));
        } else if (factor !== 1 && refUnit && catalogueUnit && !unitsMatch(refUnit, catalogueUnit)) {
          // The band is printed in a third unit nothing can be converted from.
          referenceUncertain = true;
        }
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
          matched_marker_name_ar: known ? known.name_ar || known.name : text(r.marker_name),
          marker_id: known ? known.id : null,
          is_uncategorized: !known,
          category: known ? known.category : OTHER_CATEGORY,
          subcategory: known ? known.subcategory : null,
          group_key: known ? known.group_key || null : null,
          family_key: known ? known.family_key || null : null,
          marker_form: known ? known.marker_form || null : null,
          sibling: family ? otherForm(known, family) : null,
          subtitle: known ? known.subtitle : null,
          catalogue_unit: known ? known.unit : null,
          unit_mismatch: unitMismatch,
          unit_unknown: unitUnknown,
          form_uncertain: formUncertain,
          value,
          unit,
          printed_value: printedValue,
          printed_unit: printedUnitOut,
          unit_note: unitNote,
          lab_comment: labComment,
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
          test_time: cleanTime(r.test_time),
          laboratory_name: text(r.laboratory_name) || null,
          range_source: rangeSource,
        };
      })
      // Keep repeated markers for the member to compare on the review screen.
      // Absolute and percentage forms remain separate catalogue markers.
      .sort((a: any, b: any) => new Date(a.test_date || 0).getTime() - new Date(b.test_date || 0).getTime());

    const rowDate = enriched.find((r: any) => r.test_date)?.test_date || null;
    const reportDate = /^\d{4}-\d{2}-\d{2}$/.test(result?.report_date || '') ? result.report_date : rowDate;

    return {
      report: {
        report_date: reportDate,
        collection_time: cleanTime(result?.collection_time),
        patient_name: result?.patient_name || null,
        laboratory_name: result?.laboratory_name || null,
        lab_comment: labComment
      },
      results: enriched
    };
}
