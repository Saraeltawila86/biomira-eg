import { createFileRoute } from "@tanstack/react-router";
import AdminRetest from "@/views/admin/AdminRetest";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/retest")({
  head: () => pageHead("Retest Timing", "Manage Biomira's shared retest timing settings."),
  component: AdminRetest,
});
