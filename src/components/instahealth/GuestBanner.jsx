import { Link, useLocation } from "@/lib/router";
import { Sparkles } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { useI18n } from "@/lib/i18n";

/**
 * Shown on the dashboard to visitors who are not signed in. Browsing is open,
 * so the sign-in prompt stays a soft invitation rather than a wall, and both
 * links carry the current page so the visitor lands back here afterwards.
 */
export default function GuestBanner() {
  const { isAuthenticated } = useAuth();
  const { lang } = useI18n();
  const location = useLocation();

  if (isAuthenticated) return null;

  const isAr = lang === "ar";
  const returnTo = encodeURIComponent(location.pathname + location.search);

  return (
    <div className="rounded-2xl bg-gradient-to-br from-primary/10 to-blue-50 border border-primary/20 p-4">
      <div className="flex items-start gap-3">
        <span className="w-9 h-9 rounded-xl bg-white flex items-center justify-center shrink-0">
          <Sparkles className="w-4 h-4 text-primary" />
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-slate-900">
            {isAr ? "أنت تتصفح كزائر" : "You're browsing as a guest"}
          </p>
          <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
            {isAr
              ? "سجّل الدخول لحفظ نتائجك وتقاريرك ورؤاك الصحية."
              : "Sign in to save your results, reports and health insights."}
          </p>
        </div>
      </div>
      <div className="flex gap-2 mt-3">
        <Link
          to={`/login?returnTo=${returnTo}`}
          className="flex-1 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold text-center"
        >
          {isAr ? "تسجيل الدخول" : "Log in"}
        </Link>
        <Link
          to={`/register?returnTo=${returnTo}`}
          className="flex-1 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-sm font-semibold text-center"
        >
          {isAr ? "إنشاء حساب" : "Create account"}
        </Link>
      </div>
    </div>
  );
}