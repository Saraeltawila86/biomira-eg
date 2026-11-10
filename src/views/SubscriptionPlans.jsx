import { useEffect, useState } from "react";
import { Link } from "@/lib/router";
import { AlertTriangle, CheckCircle2, CreditCard, Crown, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { api } from "@/api/client";
import AppLayout from "@/components/instahealth/AppLayout";
import TopBar from "@/components/instahealth/TopBar";
import PlanCard from "@/components/instahealth/subscription/PlanCard";
import CheckoutDialog from "@/components/instahealth/subscription/CheckoutDialog";
import { useSubscription } from "@/lib/SubscriptionContext";
import { useCurrency } from "@/hooks/useCurrency";
import { useXPayCheckout } from "@/hooks/useXPayCheckout";
import { CURRENCY_CHOICES, PAID_PLAN_IDS, PLANS } from "@/lib/appConfig";
import { daysRemaining } from "@/lib/subscription";
import { useI18n } from "@/lib/i18n";

export default function SubscriptionPlans() {
  const { t, lang, locale, formatDate } = useI18n();
  const { subscription, refresh } = useSubscription();
  const { currency, setCurrency, quote, format } = useCurrency(locale);
  const { start, check, busy, error, status } = useXPayCheckout();
  const [checkoutPlan, setCheckoutPlan] = useState(null);
  const [user, setUser] = useState(null);

  useEffect(() => {
    api.auth.me().then(setUser).catch(() => {});
  }, []);

  const isAr = lang === "ar";
  const features = isAr
    ? [
        "جميع المؤشرات الصحية والسجل الكامل",
        "مسح تقارير المختبر بالذكاء الاصطناعي",
        "رسوم الاتجاه والتحليلات",
        "تقارير PDF للطبيب",
        "تذكيرات الفحوصات",
        "دعم ذو أولوية"
      ]
    : [
        "All health markers & full history",
        "AI lab report scanning",
        "Trend charts & analytics",
        "Doctor PDF reports",
        "Test reminders",
        "Priority support"
      ];

  const trialFeatures = isAr
    ? ["وصول كامل خلال الفترة التجريبية", "بدون أي رسوم", ...features.slice(0, 3)]
    : ["Full access during the trial", "No charge at all", ...features.slice(0, 3)];

  const currentPlan = subscription || null;
  const currentIsActive = currentPlan?.status === "active";
  const remaining = currentPlan?.ends_date ? daysRemaining(currentPlan.ends_date) : 0;

  const planFeatureLists = {
    trial: trialFeatures,
    plan_2y: features,
    plan_5y: features
  };

  const planTitles = {
    trial: `${t("sub.trial")} · ${t("sub.trialPeriod")}`,
    plan_2y: t("sub.plan2y"),
    plan_5y: t("sub.plan5y")
  };

  const usdLabel = (usd) => `$${usd}`;
  // Main price in the visitor's currency; when XPay can't charge in it, the
  // local figure is an estimate and the real charge is shown underneath.
  const priceFor = (usd) => {
    const q = quote(usd);
    if (!q) return { main: usdLabel(usd), sub: null };
    const main = `${q.estimate ? "≈ " : ""}${format(q.display)}`;
    if (q.estimate) return { main, sub: `${t("pay.chargedAs")} ${format(q.charge)}` };
    return { main, sub: q.display.currency === "USD" ? null : `${usdLabel(usd)} USD` };
  };

  const renderPlan = (planId) => {
    const config = PLANS[planId];
    const isCurrent = currentIsActive && currentPlan?.plan === planId;
    const isPaid = PAID_PLAN_IDS.includes(planId);

    return (
      <PlanCard
        key={planId}
        title={planTitles[planId]}
        subtitle={t("sub.current")}
        priceLabel={config.usd > 0 ? priceFor(config.usd).main : t("sub.free")}
        originalLabel={config.originalUsd ? priceFor(config.originalUsd).main.replace("≈ ", "") : null}
        saveLabel={config.originalUsd ? t("sub.save") : null}
        localLabel={config.usd > 0 ? priceFor(config.usd).sub : null}
        features={planFeatureLists[planId]}
        badge={config.recommended ? t("sub.recommended") : null}
        highlighted={Boolean(config.recommended) && !isCurrent}
        isCurrent={isCurrent}
        ctaLabel={isPaid && !isCurrent ? t("pay.select") : null}
        onCta={() => setCheckoutPlan(planId)}
        busy={busy}
      />
    );
  };

  const activeBilledPlan = checkoutPlan ? PLANS[checkoutPlan] : null;
  const activeQuote = activeBilledPlan ? quote(activeBilledPlan.usd) : null;
  const chargeLabel = activeQuote ? format(activeQuote.charge) : usdLabel(activeBilledPlan?.usd || 0);

  return (
    <AppLayout>
      <TopBar showBack />
      <div className="px-4 pt-4 pb-6">
        <h1 className="text-2xl font-bold text-slate-900">{t("sub.title")}</h1>
        <p className="text-sm text-slate-400 mt-1">{t("sub.subtitle")}</p>

        {/* Result of a checkout */}
        {status?.state === "success" && (
          <div className="mt-4 flex items-start gap-2 rounded-2xl bg-emerald-50 border border-emerald-100 p-4 text-emerald-800">
            <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" />
            <p className="text-sm">{t("pay.success")}</p>
          </div>
        )}
        {status?.state === "failed" && (
          <div className="mt-4 flex items-start gap-2 rounded-2xl bg-rose-50 border border-rose-100 p-4 text-rose-700">
            <AlertTriangle className="w-5 h-5 mt-0.5 shrink-0" />
            <p className="text-sm">{t("pay.failed")}</p>
          </div>
        )}
        {status?.state === "pending" && (
          <div className="mt-4 flex items-start gap-2 rounded-2xl bg-amber-50 border border-amber-100 p-4 text-amber-800">
            <AlertTriangle className="w-5 h-5 mt-0.5 shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-medium">{t("pay.pending")}</p>
              <p className="text-xs mt-1">{t("pay.pendingNote")}</p>
            </div>
            <button
              onClick={() => (status.uuid ? check(status.uuid) : refresh())}
              disabled={busy}
              className="flex items-center gap-1 text-xs font-medium disabled:opacity-50"
              aria-label={t("pay.checkStatus")}
            >
              <RefreshCw className={`w-4 h-4 ${busy ? "animate-spin" : ""}`} />
              {t("pay.checkStatus")}
            </button>
          </div>
        )}

        {/* Current plan */}
        <div className="mt-4 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-2xl p-5 text-white">
          <div className="flex items-center gap-3">
            <span className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center">
              {currentIsActive ? <Crown className="w-6 h-6" /> : <Sparkles className="w-6 h-6" />}
            </span>
            <div>
              <p className="text-xs text-blue-100">{t("sub.currentPlan")}</p>
              <p className="text-xl font-bold">{currentPlan ? planTitles[currentPlan.plan] : t("sub.free")}</p>
            </div>
          </div>
          <p className="text-sm text-blue-100 mt-3">
            {currentIsActive
              ? `${t("sub.activeUntil")} ${formatDate(currentPlan.ends_date, { month: "short", day: "numeric", year: "numeric" })} · ${remaining} ${t("sub.daysLeft")}`
              : t("sub.expired")}
          </p>
        </div>

        {/* Currency */}
        <div className="mt-6">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide px-1 mb-2">{t("sub.currencyLabel")}</p>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {(CURRENCY_CHOICES.includes(currency) ? CURRENCY_CHOICES : [currency, ...CURRENCY_CHOICES]).map((code) => (
              <button
                key={code}
                onClick={() => setCurrency(code)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition ${
                  currency === code ? "bg-primary text-white" : "bg-white text-slate-500 border border-slate-200"
                }`}
              >
                {code}
              </button>
            ))}
          </div>
          {currency !== "USD" && <p className="text-[11px] text-slate-400 mt-2 px-1">{t("sub.localNote")}</p>}
        </div>

        {/* Plans */}
        <div className="mt-6 space-y-3">
          {renderPlan("trial")}
          {renderPlan("plan_2y")}
          {renderPlan("plan_5y")}
        </div>

        {/* Payment method */}
        <div className="mt-6 bg-white rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <CreditCard className="w-5 h-5 text-slate-500" />
            <p className="font-semibold text-slate-900">{t("sub.paymentMethod")}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="w-10 h-7 rounded bg-slate-800 flex items-center justify-center text-white text-[10px] font-bold">
              X
            </span>
            <div>
              <p className="text-sm font-medium text-slate-900">XPay</p>
              <p className="text-xs text-slate-400">{t("sub.managedByXPay")}</p>
            </div>
          </div>
        </div>

        <p className="mt-5 text-[11px] text-slate-400 leading-relaxed">
          {t("pay.legalPrefix")}{" "}
          <Link to="/terms" className="text-primary font-medium">
            {t("settings.terms")}
          </Link>
        </p>

        {!activeBilledPlan && busy && (
          <div className="flex justify-center py-4">
            <Loader2 className="w-5 h-5 text-primary animate-spin" />
          </div>
        )}
      </div>

      <CheckoutDialog
        open={Boolean(checkoutPlan)}
        onClose={() => setCheckoutPlan(null)}
        onConfirm={({ name, phone }) =>
          start({ plan: checkoutPlan, name, phone, currency })
        }
        busy={busy}
        error={error}
        planTitle={`${planTitles[checkoutPlan || "plan_2y"]} · ${chargeLabel}`}
        billedNote={t("pay.billedNote").replace("{amount}", chargeLabel)}
        defaultName={user?.full_name || ""}
        labels={{
          title: t("pay.checkoutTitle"),
          name: t("pay.fullName"),
          namePlaceholder: isAr ? "الاسم الأول واسم العائلة" : "First and last name",
          phone: t("pay.phone"),
          phonePlaceholder: "+201234567890",
          phoneHint: t("pay.phoneHint"),
          payNow: t("pay.payNow"),
          cancel: t("pay.cancel")
        }}
      />
    </AppLayout>
  );
}