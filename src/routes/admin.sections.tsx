import { createFileRoute } from "@tanstack/react-router";
import AdminSections from "@/views/admin/AdminSections";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/sections")({
  head: () => pageHead("Dashboard sections", "Show, hide, rename and reorder dashboard sections."),
  component: AdminSections,
});
