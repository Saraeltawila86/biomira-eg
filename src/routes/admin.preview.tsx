import { createFileRoute } from "@tanstack/react-router";
import AdminPreview from "@/views/admin/AdminPreview";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/preview")({
  head: () => pageHead("Preview and publish", "Preview draft changes and publish them to every user."),
  component: AdminPreview,
});
