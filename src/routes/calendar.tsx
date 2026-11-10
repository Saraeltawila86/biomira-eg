import { createFileRoute } from "@tanstack/react-router";
import Calendar from "@/views/Calendar";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/calendar")({
  head: () => pageHead("Testing calendar", "Plan and track your upcoming blood tests."),
  component: Calendar,
});
