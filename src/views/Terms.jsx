import { useNavigate } from "@/lib/router";
import { ArrowLeft } from "lucide-react";
import Logo from "@/components/instahealth/Logo";
import TermsDocument from "@/components/TermsDocument";
import { useI18n } from "@/lib/i18n";

/** Public page: reachable before sign-up and later from Settings. */
export default function Terms() {
  const navigate = useNavigate();
  const { t } = useI18n();

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-100">
        <div className="mx-auto max-w-[430px] flex items-center gap-2 px-4 h-14">
          <button onClick={() => navigate(-1)} className="p-1 -ms-1 text-slate-600" aria-label={t("terms.back")}>
            <ArrowLeft className="w-6 h-6 rtl:rotate-180" />
          </button>
          <Logo />
        </div>
      </header>

      <div className="mx-auto max-w-[430px] px-4 pt-5 pb-20">
        <h1 className="text-2xl font-bold text-slate-900">{t("terms.title")}</h1>
        <TermsDocument />
      </div>
    </div>
  );
}