import { createFileRoute } from "@tanstack/react-router";
import AdminRanges from "@/views/admin/AdminRanges";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/ranges")({
  head: () => pageHead("Standard Reference Ranges", "Edit the default adult reference range for every Biomira biomarker."),
  component: AdminRanges,
});
