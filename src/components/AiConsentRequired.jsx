import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { api } from "@/api/client";
import { Button } from "@/components/ui/button";
import AppLayout from "@/components/instahealth/AppLayout";
import MedicalDisclaimer from "@/components/MedicalDisclaimer";
import { useI18n } from "@/lib/i18n";
import { useNavigate } from "@/lib/router";
import { useAiAllowed } from "@/lib/privacyState";
import { latestByType } from "@/lib/consents";

/**
 * Shows AI screens only when AI processing consent is granted. With `imageNotice`
 * the member must also acknowledge, once, that the report image is sent to the
 * AI provider. The server checks consent again before every AI call.
 */
export default function AiConsentRequired({ children, imageNotice = false, disclaimer = false }) {
  const allowed = useAiAllowed();
  const { lang } = useI18n();
  const isAr = lang === "ar";
  const navigate = useNavigate();
  const [noticeOk, setNoticeOk] = useState(!imageNotice);

  useEffect(() => {
    if (!imageNotice || !allowed) return;
    api.privacy.consents().then((rows) => setNoticeOk(latestByType(rows).ai_image_notice?.status === "granted")).catch(() => {});
  }, [imageNotice, allowed]);

  if (!allowed) {
    return (
      <AppLayout>
        <div className="px-4 pt-10 text-center">
          <Sparkles className="w-10 h-10 mx-auto text-slate-300" />
          <h1 className="mt-3 text-lg font-bold">{isAr ? "ميزات الذكاء الاصطناعي متوقفة" : "AI features are off"}</h1>
          <p className="mt-2 text-sm text-slate-500 leading-relaxed">
            {isAr
              ? "لم تمنح موافقة معالجة الذكاء الاصطناعي، لذا لن تُرسل أي بيانات إلى خدمة الذكاء الاصطناعي. يمكنك إدخال النتائج يدوياً واستخدام الرسوم البيانية والتقويم، أو تفعيل الموافقة من الإعدادات."
              : "You have not given AI processing consent, so nothing is sent to the AI service. You can still enter results manually and use charts and the calendar, or turn consent on in Settings."}
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <Button onClick={() => navigate("/privacy-data")}>{isAr ? "الخصوصية والبيانات" : "Privacy & Data"}</Button>
            <Button variant="outline" onClick={() => navigate("/add/manual")}>{isAr ? "إدخال يدوي" : "Manual entry"}</Button>
          </div>
        </div>
      </AppLayout>
    );
  }

  if (!noticeOk) {
    return (
      <AppLayout>
        <div className="px-4 pt-10">
          <h1 className="text-lg font-bold">{isAr ? "قبل رفع أول تقرير" : "Before your first upload"}</h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            {isAr
              ? "تُرسل صورة التقرير أو ملفه إلى مزود الذكاء الاصطناعي (Google Gemini) لقراءة النتائج. لا نحفظ الاسم المستخرج، فقط نتيجة التطابق."
              : "The report image is sent to our AI provider (Google Gemini) to read the results. We do not keep the name it reads, only whether it matches."}
          </p>
          <MedicalDisclaimer className="mt-3" />
          <Button
            className="w-full mt-5"
            onClick={async () => {
              await api.privacy.recordConsents({ ai_image_notice: true }, lang).catch(() => null);
              setNoticeOk(true);
            }}
          >
            {isAr ? "فهمت، متابعة" : "I understand, continue"}
          </Button>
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
