import { useEffect, useRef } from "react";
import { toast } from "@/components/ui/use-toast";
import { subscribeInsightStatus } from "@/lib/insightRunner";
import { useI18n } from "@/lib/i18n";

/**
 * Shows a subtle toast when background generation finishes, on any screen but
 * the AI Insights page (which shows the insights itself).
 */
export default function InsightStatusToast() {
  const { t } = useI18n();
  const previous = useRef(null);

  useEffect(
    () =>
      subscribeInsightStatus((status) => {
        const was = previous.current;
        previous.current = status;
        if (status === "ready" && was === "generating" && window.location.pathname !== "/ai-insights") {
          toast({ title: t("insights.readyToast") });
        }
      }),
    [t]
  );

  return null;
}