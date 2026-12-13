import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import AppLayout from "@/components/instahealth/AppLayout";
import MedicalDisclaimer from "@/components/MedicalDisclaimer";
import { useI18n } from "@/lib/i18n";
import { useNavigate } from "@/lib/router";
import { useAiAllowed } from "@/lib/privacyState";

/** AI screens require consent; the server silently checks it again before every call. */
export default function AiConsentRequired({ children, disclaimer = false }) {
  const allowed = useAiAllowed();
  const { lang } = useI18n();
  const isAr = lang === "ar";
  const navigate = useNavigate();

  if (!allowed) {
    return (
      <AppLayout>
        <div className="px-4 pt-10 text-center" dir={isAr ? "rtl" : "ltr"}>
          <Sparkles className="w-10 h-10 mx-auto text-slate-300" />
          <h1 className="mt-3 text-lg font-bold">{isAr ? "ميزات الذكاء الاصطناعي متوقفة" : "AI features are off"}</h1>
          <p className="mt-2 text-sm text-slate-500 leading-relaxed">
            {isAr
              ? "لم تمنح موافقة معالجة الذكاء الاصطناعي، لذا لن تُرسل أي بيانات إلى خدمة الذكاء الاصطناعي. يمكنك إدخال النتائج يدوياً واستخدام الرسوم البيانية والتقويم، أو تفعيل الموافقة من الإعدادات > الخصوصية والموافقات."
              : "You have not given AI processing consent, so nothing is sent to the AI service. You can still enter results manually and use charts and the calendar, or turn consent on in Settings > Privacy & Consents."}
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <Button onClick={() => navigate("/privacy-data")}>{isAr ? "الخصوصية والموافقات" : "Privacy & Consents"}</Button>
            <Button variant="outline" onClick={() => navigate("/add/manual")}>{isAr ? "إدخال يدوي" : "Manual entry"}</Button>
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <>
      {disclaimer && <div className="mx-auto max-w-[430px] px-4 pt-3"><MedicalDisclaimer /></div>}
      {children}
    </>
  );
}
