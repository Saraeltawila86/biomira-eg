import { createFileRoute } from "@tanstack/react-router";
import AdminContent from "@/views/admin/AdminContent";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/content")({
  head: () => pageHead("Content", "Edit BioMira contact details and app copy."),
  component: AdminContent,
});
