import { useNavigate } from "@/lib/router";
import { Check, ChevronRight, Crown } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useSubscription } from "@/lib/SubscriptionContext";
import { planLabelKey } from "@/lib/appConfig";
import { daysRemaining } from "@/lib/subscription";

/**
 * Current plan + remaining time, linking to the plan screen.
 * Only rendered when SUBSCRIPTIONS_ENABLED is true (see src/lib/featureFlags.js).
 */
export default function SubscriptionCard() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const { subscription } = useSubscription();

  const subscribed = subscription?.status === "active";
  const remaining = subscription?.ends_date ? daysRemaining(subscription.ends_date) : 0;
  const planTitle = subscription ? t(planLabelKey(subscription.plan)) : t("settings.premium");
  const planStatusLine = !subscription
    ? t("settings.managePlan")
    : subscribed
      ? `${t("settings.remaining")}: ${remaining} ${t("sub.daysLeft")}`
      : t("sub.expired");

  return (
    <button
      onClick={() => navigate("/subscription-plans")}
      className="w-full mt-4 p-4 rounded-2xl bg-gradient-to-r from-blue-500 to-indigo-600 text-white text-left flex items-center justify-between"
    >
      <div className="flex items-center gap-3">
        <span className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
          {subscribed ? <Check className="w-5 h-5" /> : <Crown className="w-5 h-5" />}
        </span>
        <div>
          <p className="font-semibold">{planTitle}</p>
          <p className="text-xs text-blue-100 mt-0.5">{planStatusLine}</p>
        </div>
      </div>
      <ChevronRight className="w-5 h-5 text-white/70" />
    </button>
  );
}