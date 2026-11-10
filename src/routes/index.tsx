import { createFileRoute } from "@tanstack/react-router";
import Dashboard from "@/views/Dashboard";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/")({
  head: () => pageHead("Health dashboard", "Your Biomira health dashboard: marker status, health score, recent changes and next actions."),
  component: Dashboard,
});
