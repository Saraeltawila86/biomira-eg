import { createFileRoute } from "@tanstack/react-router";
import AdminDashboard from "@/views/admin/AdminDashboard";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/")({
  head: () => pageHead("Admin overview", "Biomira admin portal: users, results and system status."),
  component: AdminDashboard,
});
