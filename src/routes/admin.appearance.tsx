import { createFileRoute } from "@tanstack/react-router";
import AdminAppearance from "@/views/admin/AdminAppearance";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/appearance")({
  head: () => pageHead("Appearance", "Edit the Biomira theme colours and corner radius."),
  component: AdminAppearance,
});
