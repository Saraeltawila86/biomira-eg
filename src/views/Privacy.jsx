import { useNavigate } from "@/lib/router";
import { ArrowLeft } from "lucide-react";
import Logo from "@/components/instahealth/Logo";
import { useI18n } from "@/lib/i18n";
import { PRIVACY_SECTIONS } from "@/lib/privacyContent";
import { PRIVACY_UPDATED, PRIVACY_VERSION } from "@/lib/consents";

/** Public Privacy Policy page (English/Arabic). */
export default function Privacy() {
  const navigate = useNavigate();
  const { lang } = useI18n();
  const isAr = lang === "ar";
  const sections = PRIVACY_SECTIONS[isAr ? "ar" : "en"];
  return (
    <div className="min-h-screen bg-background" dir={isAr ? "rtl" : "ltr"}>
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-100">
        <div className="mx-auto max-w-[430px] flex items-center gap-2 px-4 h-14">
          <button onClick={() => navigate(-1)} className="p-1 -ms-1 text-slate-600" aria-label={isAr ? "رجوع" : "Back"}>
            <ArrowLeft className="w-6 h-6 rtl:rotate-180" />
          </button>
          <Logo />
        </div>
      </header>
      <div className="mx-auto max-w-[430px] px-4 pt-5 pb-20">
        <h1 className="text-2xl font-bold">{isAr ? "سياسة الخصوصية" : "Privacy Policy"}</h1>
        <p className="text-xs text-slate-400 mt-1">
          {isAr ? "الإصدار" : "Version"} {PRIVACY_VERSION} · {isAr ? "آخر تحديث" : "Last updated"} {PRIVACY_UPDATED}
        </p>
        <p className="mt-3 rounded-lg bg-amber-50 border border-amber-100 p-3 text-xs text-amber-900">
          {isAr ? "مسودة: يجب أن يراجعها محامٍ قبل الإطلاق." : "Draft: must be reviewed by a lawyer before launch."}
        </p>
        {sections.map(([title, paras]) => (
          <section key={title} className="mt-5">
            <h2 className="text-base font-semibold">{title}</h2>
            <ul className="mt-2 space-y-1.5 list-disc ps-5 text-sm text-slate-600 leading-relaxed">
              {paras.map((p) => <li key={p}>{p}</li>)}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
