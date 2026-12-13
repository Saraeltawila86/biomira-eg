// Consent definitions shown on the consent screen and in Settings > Privacy & Consents.
// Bump CONSENT_VERSION whenever any consent text, the Terms or the Privacy Policy
// changes: every member is then asked to answer again at next sign-in.
export const CONSENT_VERSION = "2026-12-13";
export const PRIVACY_VERSION = "1.1";
export const PRIVACY_UPDATED = "2026-12-13";
export const APP_VERSION = "2.5.0";

export const CONSENTS = [
  {
    type: "terms", required: true, link: "/terms",
    en: "I have read and agree to the Terms & Conditions and Disclaimer.",
    ar: "قرأت وأوافق على الشروط والأحكام وإخلاء المسؤولية."
  },
  {
    type: "privacy", required: true, link: "/privacy",
    en: "I have read the Privacy Policy.",
    ar: "قرأت سياسة الخصوصية."
  },
  {
    type: "health_data", required: true,
    en: "I consent to Biomira storing and processing my lab reports and health data (results, units, reference ranges, dates, date of birth and gender) to provide the service: tracking, charts, reminders and reports.",
    ar: "أوافق على أن يخزن Biomira تقاريري المخبرية وبياناتي الصحية ويعالجها (النتائج والوحدات والنطاقات المرجعية والتواريخ وتاريخ الميلاد والجنس) لتقديم الخدمة: المتابعة والرسوم البيانية والتذكيرات والتقارير."
  },
  {
    type: "ai_processing", required: false, ai: true,
    introEn: "The report image or file is processed by Google Gemini. It may contain your name; where possible, your name and contact details are not sent for insights. You can withdraw this in Settings > Privacy & Consents.",
    introAr: "يعالج Google Gemini صورة التقرير أو ملفه، وقد يتضمن التقرير اسمك. وعند إنشاء الرؤى لا تُرسل بيانات اسمك أو تواصلك حيثما أمكن. يمكنك سحب الموافقة من الإعدادات > الخصوصية والموافقات.",
    en: "I consent to my lab report images and values being sent to our AI service (named in the Privacy Policy) to read results and generate insights. AI can make mistakes. If I decline, camera scanning, image upload extraction and AI insights stay off; manual entry, charts and the calendar still work.",
    ar: "أوافق على إرسال صور تقاريري المخبرية وقيم تحاليلي إلى خدمة الذكاء الاصطناعي (المذكورة في سياسة الخصوصية) لقراءة النتائج وإنشاء الرؤى. قد يخطئ الذكاء الاصطناعي. إذا رفضت، يتوقف المسح بالكاميرا واستخراج الصور المرفوعة ورؤى الذكاء الاصطناعي؛ ويبقى الإدخال اليدوي والرسوم البيانية والتقويم متاحاً."
  },
  {
    type: "age_18", required: true,
    en: "I confirm I am 18 or older.",
    ar: "أؤكد أن عمري 18 عاماً أو أكثر."
  },
  {
    type: "marketing", required: false,
    en: "Optional: send me product updates and news.",
    ar: "اختياري: أرسلوا لي تحديثات المنتج والأخبار."
  },
  {
    type: "analytics", required: false,
    en: "Optional: allow privacy-friendly usage analytics (no health data).",
    ar: "اختياري: السماح بإحصاءات استخدام تحترم الخصوصية (بدون بيانات صحية)."
  }
];

export const REQUIRED_TYPES = CONSENTS.filter((c) => c.required).map((c) => c.type);

/** Latest record per consent type, from rows sorted newest first or not. */
export function latestByType(rows) {
  const out = {};
  for (const r of [...(rows || [])].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))) {
    if (!out[r.consent_type]) out[r.consent_type] = r;
  }
  return out;
}

/** True when the member must see the consent screen again. */
export function needsConsentScreen(rows, version = CONSENT_VERSION) {
  const latest = latestByType(rows);
  for (const t of REQUIRED_TYPES) {
    const r = latest[t];
    if (!r || r.status !== "granted" || r.version !== version) return true;
  }
  // The AI choice must have been answered (either way) for this version.
  const ai = latest.ai_processing;
  return !ai || ai.version !== version;
}

export function hasAiConsent(rows) {
  return latestByType(rows).ai_processing?.status === "granted";
}
