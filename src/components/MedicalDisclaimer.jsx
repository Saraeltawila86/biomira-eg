import { Info } from "lucide-react";
import { useI18n } from "@/lib/i18n";

/** Short medical disclaimer shown at sign-up, on AI Insights and on the retest planner. */
export default function MedicalDisclaimer({ className = "" }) {
  const { lang } = useI18n();
  const isAr = lang === "ar";
  return (
    <div className={`flex gap-2 rounded-xl bg-amber-50 border border-amber-100 p-3 text-xs text-amber-900 leading-relaxed ${className}`}>
      <Info className="w-4 h-4 shrink-0 mt-0.5" />
      <p>
        {isAr
          ? "Biomira أداة لحفظ السجلات والمعلومات، وليست جهازاً طبياً ولا تقدم تشخيصاً. قد يخطئ الذكاء الاصطناعي. تحقق دائماً من التقرير الأصلي واستشر طبيباً مؤهلاً. في الحالات الطارئة اتصل بالطوارئ فوراً."
          : "Biomira is a record-keeping and information tool, not a medical device, and does not diagnose. AI can make mistakes. Always check the original report and talk to a qualified doctor. In an emergency, call emergency services."}
      </p>
    </div>
  );
}
