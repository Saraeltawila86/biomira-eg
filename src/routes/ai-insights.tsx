import { createFileRoute } from "@tanstack/react-router";
import AIInsights from "@/views/AIInsights";
import AiConsentRequired from "@/components/AiConsentRequired";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/ai-insights")({
  head: () => pageHead("AI insights", "Educational AI insights across all your saved health markers."),
  component: () => (
    <AiConsentRequired>
      <AIInsights />
    </AiConsentRequired>
  ),
});
