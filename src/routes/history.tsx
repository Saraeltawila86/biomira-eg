import { createFileRoute } from "@tanstack/react-router";
import History from "@/views/History";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/history")({
  head: () => pageHead("History and analytics", "See every saved lab result and how each health marker changed over time."),
  component: History,
});
