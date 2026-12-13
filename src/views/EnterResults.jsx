import { useState } from "react";
import { useNavigate } from "@/lib/router";
import { FileText, Camera, UploadCloud, RefreshCw } from "lucide-react";
import AppLayout from "@/components/instahealth/AppLayout";
import TopBar from "@/components/instahealth/TopBar";
import { useI18n } from "@/lib/i18n";
import { useAiAllowed } from "@/lib/privacyState";

const METHOD_KEYS = [
  { key: "manual", titleKey: "enter.manual", subKey: "enter.manualSub", Icon: FileText, bg: "bg-blue-50", color: "text-blue-500" },
  { key: "camera", titleKey: "enter.camera", subKey: "enter.cameraSub", Icon: Camera, bg: "bg-purple-50", color: "text-purple-500" },
  { key: "upload", titleKey: "enter.upload", subKey: "enter.uploadSub", Icon: UploadCloud, bg: "bg-emerald-50", color: "text-emerald-500" },
  { key: "lab", titleKey: "enter.lab", subKey: "enter.labSub", Icon: RefreshCw, bg: "bg-amber-50", color: "text-amber-500" }
];

export default function EnterResults() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const aiAllowed = useAiAllowed();
  const [showLabSoon, setShowLabSoon] = useState(false);
  return (
    <AppLayout>
      <TopBar showBack right={
        <span className="px-3 py-1 rounded-full bg-accent text-accent-foreground text-xs font-medium">{t("topbar.captureHub")}</span>
      } />
      <div className="px-4 pt-6 pb-6">
        <h1 className="text-2xl font-bold text-slate-900">{t("enter.title")}</h1>
        <p className="text-sm text-slate-400 mt-1">{t("enter.subtitle")}</p>

        <div className="grid grid-cols-2 gap-3 mt-6">
          {METHOD_KEYS.map(m => (
            <button
              key={m.key}
              disabled={!aiAllowed && (m.key === "camera" || m.key === "upload")}
              onClick={() => {
                if (m.key === "manual") navigate("/add/manual");
                else if (m.key === "camera") navigate("/add/scan?mode=camera");
                else if (m.key === "upload") navigate("/add/scan?mode=upload");
                else setShowLabSoon(true);
              }}
              className="bg-white rounded-3xl p-5 text-left shadow-sm hover:shadow-md transition flex flex-col gap-3 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:shadow-sm"
            >
              <span className={`w-12 h-12 rounded-2xl ${m.bg} flex items-center justify-center`}>
                <m.Icon className={`w-6 h-6 ${m.color}`} strokeWidth={2} />
              </span>
              <div>
                <p className="font-semibold text-slate-900">{t(m.titleKey)}</p>
                <p className="text-xs text-slate-400 mt-0.5">{t(m.subKey)}</p>
              </div>
            </button>
          ))}
        </div>
        {!aiAllowed && (
          <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 text-center">
            <p className="text-xs leading-relaxed text-slate-500">{t("enter.aiConsentNeeded")}</p>
            <button onClick={() => navigate("/privacy-data")} className="mt-2 min-h-11 px-3 text-sm font-semibold text-primary">
              {t("enter.enableAiConsent")}
            </button>
          </div>
        )}
      </div>
      {showLabSoon && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-6">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShowLabSoon(false)} />
          <div className="relative bg-white rounded-3xl p-6 max-w-[320px] text-center">
            <span className="w-14 h-14 rounded-2xl bg-amber-50 flex items-center justify-center mx-auto">
              <RefreshCw className="w-7 h-7 text-amber-500" />
            </span>
            <h3 className="text-lg font-bold text-slate-900 mt-4">{t("lab.comingSoon")}</h3>
            <p className="text-sm text-slate-400 mt-1.5">{t("lab.comingSoonDesc")}</p>
            <button onClick={() => setShowLabSoon(false)} className="mt-5 w-full py-3 rounded-xl bg-primary text-white font-semibold text-sm">{t("lab.comingSoonBtn")}</button>
          </div>
        </div>
      )}
    </AppLayout>
  );
}