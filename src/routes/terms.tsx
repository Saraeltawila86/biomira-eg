import { createFileRoute } from "@tanstack/react-router";
import Terms from "@/views/Terms";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/terms")({
  head: () => pageHead("Disclaimer and Terms", "Read the Biomira disclaimer and terms and conditions.", "/terms"),
  component: Terms,
});
