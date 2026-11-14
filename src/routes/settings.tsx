import { createFileRoute } from "@tanstack/react-router";
import Settings from "@/views/Settings";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/settings")({
  head: () => pageHead("Settings", "Manage your BioMira profile, language and account."),
  component: Settings,
});
