import { createFileRoute } from "@tanstack/react-router";
import Privacy from "@/views/Privacy";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/privacy")({
  head: () => pageHead("Privacy Policy", "How Biomira collects, uses and protects your lab results and personal data.", "/privacy"),
  component: Privacy,
});
