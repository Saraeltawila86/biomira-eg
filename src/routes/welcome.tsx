import { createFileRoute } from "@tanstack/react-router";
import Welcome from "@/views/Welcome";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/welcome")({
  head: () => pageHead("Welcome", "BioMira: your health in perspective. Track lab results and understand what changed."),
  component: Welcome,
});
