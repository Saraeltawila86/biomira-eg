// Educational insight prompts. Every value, limit, date, status, count, trend
// and retest interval is computed by the app before Gemini writes prose.
import { invokeLLM } from "./ai.server";
import { englishInsightMarkerNames } from "../insightMarkerNames";
import { insightHasWrongLanguage, validCollectiveNarrative, validMarkerNarrative } from "./insightValidation";

type Usage = { input_tokens?: number; output_tokens?: number; total_tokens?: number };
type Hooks = { onUsage?: (usage: Usage) => void };

async function insightRequest(options: any, language: string, valid: (value: any) => boolean, hooks: Hooks) {
  let response = await invokeLLM<any>({ ...options, onUsage: hooks.onUsage });
  if (!valid(response)) throw new Error("The AI service returned an incomplete answer. Please retry.");
  if (!insightHasWrongLanguage(response, language)) return response;

  // A wrong-language answer gets exactly one automatic correction attempt.
  response = await invokeLLM<any>({
    ...options,
    prompt: `${options.prompt}\n\nYour previous answer used the wrong language. Rewrite the explanations in ${language === "ar" ? "Modern Standard Arabic" : "English"}, but keep all marker names in English, preserving the same JSON fields and all supplied facts.`,
    onUsage: hooks.onUsage,
  });
  if (!valid(response)) throw new Error("The AI service returned an incomplete answer. Please retry.");
  if (insightHasWrongLanguage(response, language)) throw new Error("The AI service answered in the wrong language. Please use Retry.");
  return response;
}

export async function healthInsights(body: any, hooks: Hooks = {}) {
  const { markerName, markerNameAr, markerGroup, markerUnit, optimalLower, optimalUpper, referenceLabel, results, language, history } = body;
  const isAr = language === "ar";
  const langDirective = isAr
    ? "Respond in Modern Standard Arabic with simple wording, but ALWAYS keep marker names exactly in English as supplied. Never translate marker names. Keep values and units readable, for example 12.5 g/dL."
    : "Respond ONLY in English. Keep values and units readable, for example 12.5 g/dL.";
  const prompt = `You are a wellness information assistant, NOT a doctor.
${langDirective}
Marker: ${markerName}${markerGroup ? ` (${markerGroup})` : ""}
Unit: ${markerUnit}
App limits: lower ${optimalLower ?? "none"}, upper ${optimalUpper ?? "none"}. Printed reference context: ${referenceLabel || "not printed"}.
All saved results: ${JSON.stringify(results)}
App-computed history: ${JSON.stringify(history || null)}

Never diagnose or name a specific disease or condition as the likely cause. Never recommend, name or dose any medicine, supplement or treatment. Use ONLY the real saved data and app-calculated limits, statuses and history. Never invent values or re-classify results. Do not use the lab's own comment text. Results on the same day with different confirmed times or time-of-day choices are separate measurements. Describe day-to-day or within-day variation only as an observation and never judge which measurement is correct. Use each supplied test_time, time_of_day and context_tag; never invent missing times. Return 3-4 short bullets covering a statistical summary, general healthy lifestyle information and next actions. For Needs attention, recommend seeing a doctor promptly. Return JSON with an "insights" array of strings.`;
  const response = await insightRequest({
    prompt,
    schemaName: "marker_insights",
    maxTokens: 1400,
    response_json_schema: { type: "object", properties: { insights: { type: "array", items: { type: "string" } } }, required: ["insights"] }
  }, isAr ? "ar" : "en", validMarkerNarrative, hooks);
  return englishInsightMarkerNames(response, [{ name: markerName, nameAr: markerNameAr }]);
}

export async function collectiveInsights(body: any, hooks: Hooks = {}) {
  const { language, stats, keyFindings, trends, dataQuality, markers, patient, history, relatedPatterns, monitoring } = body || {};
  const isAr = language === "ar";
  const langDirective = isAr
    ? "Respond in Modern Standard Arabic with simple wording, but ALWAYS keep every marker name in English using name or marker from the supplied catalogue. Never use nameAr or markerAr in output. This applies to marker fields AND names within every explanation, question and summary. Keep values and units readable (for example 12.5 g/dL)."
    : "Respond ONLY in the selected language: English. Keep values and units readable (for example 12.5 g/dL).";
  const prompt = `You write educational health information using ONLY app-computed data. You are not a doctor and this is not medical advice.
${langDirective}

APP-COMPUTED COUNTS: ${JSON.stringify(stats)}
FLAGGED MARKERS WITH FINAL LIMITS AND STATUSES: ${JSON.stringify(keyFindings || [])}
SHORT TRENDS: ${JSON.stringify(trends || [])}
ALL-RESULT HISTORY ANALYSIS (numbers are final; do not calculate again): ${JSON.stringify(history || [])}
RELATED-MARKER OBSERVATIONS ONLY: ${JSON.stringify(relatedPatterns || [])}
RETEST WINDOWS FROM PLAN RETEST RULES: ${JSON.stringify(monitoring || [])}
DATA QUALITY: ${JSON.stringify(dataQuality || {})}
USER CONTEXT (age and sex only; never infer a condition): ${JSON.stringify(patient || {})}
CATALOGUE NAMES (name and nameAr): ${JSON.stringify(markers || [])}

STRICT RULES (include literally and obey each):
- Never diagnose or name a specific disease or condition as the likely cause. Use wording such as "can be associated with many factors" and "discuss with your doctor".
- Never recommend, name or dose any medicine, supplement or treatment.
- Use ONLY the user's real saved data and the limits and statuses calculated by the app. Never invent values, limits, dates or counts. Do not re-classify results.
- Do not use the lab's own comment text.
- Calm, supportive, non-alarming tone. Recommend seeing a doctor promptly for "Needs attention" results.
- End with: "AI-generated content may contain mistakes. It is not medical advice. Please verify with your doctor." Translate this closing note when Arabic is selected and append it to overview.
- Families with absolute and percentage forms are ONE marker, counted once using the app's counting result. Never convert the forms into each other.
- Missing lower limits (including 0) mean no lower limit. Never invent a limit.
- Results on the same day with different confirmed times or time-of-day choices are separate measurements. Describe day-to-day or within-day variation only as an observation and never judge which measurement is correct. Use supplied testTime/test_time, timeOfDay/time_of_day and contextTag/context_tag values; never invent missing times.

Return structured JSON with separate fields:
1. overview: 2-4 calm sentences using only the supplied counts, ending with the required closing note.
2. education: one {markerId, marker, explanation} per flagged marker; what it measures and why it matters in simple language.
3. factors: one {markerId, marker, direction, factors, doctorNote} per flagged marker. direction is low or high based on the supplied value and limit. factors is a general educational list titled by the UI as factors commonly associated with the result. Include common lifestyle, diet, hydration, sleep, physiological, general medication-related and other influences where relevant. Never say which factor applies to this user. doctorNote must say only a doctor can determine the cause.
4. lifestyle: general non-prescriptive nutrition, sleep, activity and hydration information, such as foods commonly rich in a nutrient. No doses, supplements, medicines or treatment plans.
5. history: one {markerId, marker, summary} per supplied history item. Describe direction, size and speed of change, highest/lowest values with dates, observed outside-range duration, status changes and whether latest is best/worst so far, using ONLY the supplied computed facts.
6. relatedMarkers: {category, note} observations from RELATED-MARKER OBSERVATIONS ONLY; never infer a cause. Empty array if none.
7. questions: exactly 3 to 5 specific questions for the user's doctor based on flagged markers and history.
8. followUp: general follow-up information, including prompt doctor review for Needs attention.
9. monitorNext: {markerId, marker, note} entries using the supplied Plan retest intervals/windows exactly; never choose different intervals.
10. dataQualityNotes: notes about missing markers, old results, uncertain values and converted units using only supplied data quality facts.
Keep every explanation, factor, summary and note brief: one or two short sentences each.
Return only the JSON object described by the schema.`;

  const entry = (extra: any) => ({ type: "object", properties: { markerId: { type: "string" }, marker: { type: "string" }, ...extra.properties }, required: ["markerId", "marker", ...(extra.required || [])] });
  const response = await insightRequest({
    prompt,
    schemaName: "collective_insights_rich",
    maxTokens: 16000,
    response_json_schema: {
      type: "object",
      properties: {
        overview: { type: "string" },
        education: { type: "array", items: entry({ properties: { explanation: { type: "string" } }, required: ["explanation"] }) },
        factors: { type: "array", items: entry({ properties: { direction: { type: "string", enum: ["low", "high"] }, factors: { type: "array", items: { type: "string" } }, doctorNote: { type: "string" } }, required: ["direction", "factors", "doctorNote"] }) },
        lifestyle: { type: "array", items: { type: "string" } },
        history: { type: "array", items: entry({ properties: { summary: { type: "string" } }, required: ["summary"] }) },
        relatedMarkers: { type: "array", items: { type: "object", properties: { category: { type: "string", enum: ["Core", "Lipids", "Nutrients"] }, note: { type: "string" } }, required: ["category", "note"] } },
        questions: { type: "array", minItems: 3, maxItems: 5, items: { type: "string" } },
        followUp: { type: "array", items: { type: "string" } },
        monitorNext: { type: "array", items: entry({ properties: { note: { type: "string" } }, required: ["note"] }) },
        dataQualityNotes: { type: "array", items: { type: "string" } }
      },
      required: ["overview", "education", "factors", "lifestyle", "history", "relatedMarkers", "questions", "followUp", "monitorNext", "dataQualityNotes"]
    }
  }, isAr ? "ar" : "en", validCollectiveNarrative, hooks);
  return englishInsightMarkerNames(response, [...(markers || []), ...(keyFindings || []), ...(history || [])]);
}
