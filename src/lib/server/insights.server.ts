// Educational insight prompts, ported verbatim from the Base44 functions
// `generateHealthInsights` and `generateCollectiveInsights`. Every number is
// computed by the app; the model only writes prose.
import { invokeLLM } from "./ai.server";

export async function healthInsights(body: any, apiKey: string) {
    const { markerName, markerGroup, markerUnit, optimalLower, optimalUpper, referenceLabel, results, language } = body;
    const langDirective = language === 'ar' ? 'Respond only in Arabic.' : 'Respond only in English.';

    const prompt = `You are a wellness information assistant, NOT a doctor. You must NEVER diagnose any medical condition and NEVER suggest, name, or recommend any medication, supplement dosage, or treatment. Stay strictly within these three categories:
1. A short statistical summary of the data (current value, trend across the results provided).
2. General healthy lifestyle recommendations (diet, exercise, sleep, hydration - never medication).
3. Suggested next actions (e.g. "recheck in 3 months", "discuss this trend with your doctor") - never a diagnosis or treatment.

${langDirective}
Use ONLY the results listed below, which come from this user's own uploaded lab reports. Never invent, assume, guess or add a result, a value or a date that is not present below.

Marker: ${markerName}${markerGroup ? ` (${markerGroup})` : ''}
Unit: ${markerUnit}
Reference limits supplied by the app: ${optimalLower != null ? `lower ${optimalLower} ` : ''}${optimalUpper != null ? `upper ${optimalUpper}` : ''}${optimalLower == null && optimalUpper == null ? 'none stored' : ''} ${markerUnit}
Printed reference text (context only): ${referenceLabel || 'not printed'}

Recent test results (most recent first):
${results.map((r: any) => `  - ${r.test_date}: ${r.value} ${r.unit} | app status: ${r.status} | limits: ${r.lowerLimit != null ? `lower ${r.lowerLimit}` : ''}${r.upperLimit != null ? `upper ${r.upperLimit}` : ''}`).join('\n')}

Use ONLY the limits and statuses given above. Never invent, widen or narrow a limit and never re-classify a result; the printed reference text is context only. A missing lower limit (or a lower limit of 0) means there is NO lower limit: never call a value low because of it.

Return 3-4 short bullet points covering the three categories above. If a result needs attention, phrase it as "consult your doctor about X" rather than naming a condition or medication. Return as a JSON object with an "insights" array of strings.`;

    const response = await invokeLLM({
      prompt,
      schemaName: "marker_insights",
      response_json_schema: {
        type: 'object',
        properties: {
          insights: {
            type: 'array',
            items: { type: 'string' }
          }
        },
        required: ['insights']
      }
    }, apiKey);

    return response;
}

export async function collectiveInsights(body: any, apiKey: string) {
    const { language, stats, keyFindings, trends, dataQuality, markers, patient } = body || {};

    const isAr = language === 'ar';
    const langDirective = isAr
      ? 'Respond ONLY in Arabic (Modern Standard Arabic), and write the closing note in Arabic as well.'
      : 'Respond ONLY in English.';

    const total = Number(stats?.total) || 0;
    const tested = Number(stats?.tested) || 0;
    const optimal = Number(stats?.optimal) || 0;
    const slightlyOutside = Number(stats?.slightlyOutside) || 0;
    const attention = Number(stats?.attention) || 0;

    const findings = Array.isArray(keyFindings) ? keyFindings : [];
    const findingsBlock = findings.length
      ? findings
          .map((f: any) => {
            const distance =
              typeof f.distancePercent === 'number'
                ? ` | ${f.distancePercent}% beyond the nearest limit`
                : '';
            const bounds = [
              f.lowerLimit != null ? `lower limit ${f.lowerLimit}` : null,
              f.upperLimit != null ? `upper limit ${f.upperLimit}` : null
            ]
              .filter(Boolean)
              .join(', ');
            const printed = f.referenceLabel ? ` | printed reference text: "${f.referenceLabel}"` : '';
            const group = f.category ? ` [${[f.category, f.subcategory, f.groupKey].filter(Boolean).join(' › ')}]` : '';
            const form =
              f.markerForm === 'absolute'
                ? ' | form: absolute count (this is the counted result of its family)'
                : f.markerForm === 'percent'
                  ? ' | form: percentage (this is the counted result of its family)'
                  : '';
            const support =
              Array.isArray(f.supporting) && f.supporting.length
                ? ` | other form of the SAME cell type, supporting data only and never counted again: ${f.supporting
                    .map((s: any) => `${s.form} ${s.value} ${s.unit || ''} (${s.status})`)
                    .join(', ')}`
                : '';
            return `- ${f.marker}${group}: ${f.value} ${f.unit || ''} | reference limits given by the app: ${
              bounds || 'none stored'
            }${printed} | app status: ${f.status}${distance} | result date: ${f.testDate}${form}${support}`;
          })
          .join('\n')
      : 'None. Every tested marker is inside its reference limits.';

    const trendList = Array.isArray(trends) ? trends : [];
    const trendsBlock = trendList.length
      ? trendList
          .map(
            (tr: any) =>
              `- ${tr.marker}${tr.category ? ` [${[tr.category, tr.subcategory].filter(Boolean).join(' › ')}]` : ''}: ${tr.direction} (previous ${tr.previous?.value} ${tr.unit || ''} on ${
                tr.previous?.date
              } → latest ${tr.latest?.value} ${tr.unit || ''} on ${tr.latest?.date})`
          )
          .join('\n')
      : 'No marker has more than one saved result yet, so there are no trends.';

    const dq: string[] = [];
    if (Number(dataQuality?.missingMarkers) > 0) {
      dq.push(`${dataQuality.missingMarkers} of the ${total} supported markers have no saved result yet`);
    }
    if (dataQuality?.oldestDate) dq.push(`oldest result analysed: ${dataQuality.oldestDate}`);
    if (Number(dataQuality?.uncertainCount) > 0) {
      dq.push(`${dataQuality.uncertainCount} saved values are marked uncertain and should be verified`);
    }
    const dqBlock = dq.length ? dq.join('\n') : 'No data quality problems were detected.';

    const markersBlock = (Array.isArray(markers) ? markers : [])
      .map(
        (m: any) =>
          `- ${m.name} (${m.group || m.category}): ${m.unit || ''}${
            m.family
              ? ` [ONE marker printed in two forms: absolute ${m.forms?.absolute || '—'} / percentage ${m.forms?.percent || '—'}]`
              : ''
          }`
      )
      .join('\n');

    const age = Number(patient?.age);
    const ageText = Number.isFinite(age) && age > 0 ? `${age} years` : 'not provided';
    const genderText =
      patient?.gender === 'male' ? 'Male' : patient?.gender === 'female' ? 'Female' : 'not provided';
    const patientBlock = `PATIENT CONTEXT (supplied by the app; use it only to keep the general information appropriate for this age and sex):
- Age: ${ageText}
- Sex: ${genderText}`;

    const prompt = `You write educational health information for a patient, using ONLY data the app has already computed below. You are not a doctor and you do not give medical advice.

APP-COMPUTED SUMMARY (these numbers are final — never change, recompute or estimate them):
- Supported markers in the Biomira catalogue: ${total} (the only total you may mention)
- Markers tested (distinct supported markers with at least one saved result): ${tested}
- Normal: ${optimal}
- Slightly outside the reference range: ${slightlyOutside}
- Needs attention: ${attention}

KEY FINDINGS (value, unit, reference limits, status and distance all supplied by the app):
${findingsBlock}

TRENDS (only for markers that have earlier results):
${trendsBlock}

DATA QUALITY NOTES:
${dqBlock}

${patientBlock}

SUPPORTED MARKERS (name, category › sub-category, unit):
${markersBlock}

${langDirective}

STRICT RULES (follow every one of them):
- Never diagnose or suggest a specific disease or condition as the likely cause. Use wording such as "can be associated with many factors" and "discuss with your doctor".
- Some markers are FAMILIES: one cell type (Neutrophils, Lymphocytes, Monocytes, Eosinophils, Basophils) printed both as an ABSOLUTE COUNT and as a PERCENTAGE. A family is ONE marker and is counted ONCE, by the result the app marks as the counted one. Never present the two forms as two separate markers, never count a supporting result a second time, and never convert one form into the other.
- A reference range with no lower limit (or a lower limit of 0) means there is NO lower limit: never describe a value as low because of a zero lower limit.
- Laboratory comments are not part of this data. Never quote, paraphrase or infer a comment written by a laboratory.
- Never recommend, name, or dose any medicine, supplement, or treatment.
- Use ONLY the user's real saved data and reference ranges. Never invent values, ranges, dates, or marker counts. You may use the PATIENT CONTEXT age and sex only to keep the general education appropriate for that age and sex; never infer a condition from them.
- Use ONLY the lower limit, upper limit and status given by the app. Never invent, widen, narrow or re-classify them, and never describe a result as normal, borderline or high based on any other range. You may quote the printed reference text for context only, without drawing a different conclusion from it.
- Use a calm, supportive, non-alarming tone.
- Respond ONLY in the language selected in Settings (English or Arabic), with correct RTL layout for Arabic.
- End the "overview" field with this short note, translated if the selected language is Arabic: "AI-generated content may contain mistakes. It is not medical advice. Please verify with your doctor."

Write exactly these fields:
1. "overview": two to four calm sentences summarising the picture. Say that ${tested} of ${total} supported markers have been tested (never a different total), mention how many are normal, slightly outside and needing attention using only the summary above. End with the note described in the rules.
2. "education": one entry per marker listed under KEY FINDINGS. Explain in one or two simple sentences what that marker generally measures and what it can commonly be associated with, as general information only (for example "Ferritin reflects the body's iron stores"). Never conclude a cause.
3. "relatedMarkers": short notes where several results together are worth discussing with a doctor (for example two related markers both low), without concluding what the cause is. Each entry has "category" (the catalogue category of the markers involved: Core, Lipids or Nutrients) and "note". Use the marker names exactly as listed above. Empty array if nothing applies.
4. "lifestyle": general, non-prescriptive wellbeing and nutrition information only (for example "foods commonly rich in iron include..."). No doses, no treatment plans, no supplements.
5. "questions": three to five short questions the patient can bring to a consultation with their doctor.
6. "followUp": when to consider retesting or speaking to a healthcare professional, including a clear recommendation to see a doctor promptly for any result marked "Needs attention".

Return only the JSON object described by the schema.`;

    const response = await invokeLLM({
      prompt,
      schemaName: "collective_insights",
      response_json_schema: {
        type: 'object',
        properties: {
          overview: { type: 'string' },
          education: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                marker: { type: 'string' },
                explanation: { type: 'string' }
              },
              required: ['marker', 'explanation']
            }
          },
          relatedMarkers: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                category: { type: 'string', enum: ['Core', 'Lipids', 'Nutrients'] },
                note: { type: 'string' }
              },
              required: ['category', 'note']
            }
          },
          lifestyle: { type: 'array', items: { type: 'string' } },
          questions: { type: 'array', items: { type: 'string' } },
          followUp: { type: 'array', items: { type: 'string' } }
        },
        required: ['overview', 'education', 'relatedMarkers', 'lifestyle', 'questions', 'followUp']
      }
    }, apiKey);

    return response;
}
