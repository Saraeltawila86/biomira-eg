import { createFileRoute } from "@tanstack/react-router";
import AdminRetest from "@/views/admin/AdminRetest";

export const Route = createFileRoute("/admin/retest")({
  component: AdminRetest,
});
