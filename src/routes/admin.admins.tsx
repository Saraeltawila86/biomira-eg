import { createFileRoute } from "@tanstack/react-router";
import AdminAdmins from "@/views/admin/AdminAdmins";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/admins")({
  head: () => pageHead("Administrators", "Manage who can open the Biomira admin portal."),
  component: AdminAdmins,
});
