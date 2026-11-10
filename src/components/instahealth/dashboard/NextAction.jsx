import { useNavigate } from "@/lib/router";
import { AlertCircle, CalendarClock, ChevronRight, Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n";

export default function NextAction({ upcomingCount = 0, missedCount = 0 }) {
  const navigate = useNavigate();
  const { t } = useI18n();
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex-1 flex flex-col">
      <h3 className="text-sm font-semibold text-slate-900 mb-3">{t("dash.nextAction")}</h3>
      <div className="space-y-2.5 flex-1">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarClock className="w-4 h-4 text-blue-600" />
            <span className="text-xs text-slate-600">{t("dash.upcoming")}</span>
          </div>
          <span className="text-sm font-bold text-slate-900">{upcomingCount}</span>
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-500" />
            <span className="text-xs text-slate-600">{t("dash.missed")}</span>
          </div>
          <span className="text-sm font-bold text-slate-900">{missedCount}</span>
        </div>
      </div>
      <button
        onClick={() => navigate("/ai-insights")}
        className="mt-3 w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 transition"
      >
        <Sparkles className="w-3.5 h-3.5" />
        {t("nav.insights")}
        <ChevronRight className="w-3 h-3" />
      </button>
    </div>
  );
}