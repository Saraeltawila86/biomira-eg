import { createFileRoute } from "@tanstack/react-router";
import AdminCompliance from "@/views/admin/AdminCompliance";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/compliance")({
  head: () => pageHead("Security & Compliance", "Biomira privacy requests, deletion queue and breach log."),
  component: AdminCompliance,
});
