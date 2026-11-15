import { createFileRoute } from "@tanstack/react-router";
import Reports from "@/views/Reports";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/reports")({
  head: () => pageHead("Lab reports", "Browse the lab reports you uploaded to Biomira."),
  component: Reports,
});
