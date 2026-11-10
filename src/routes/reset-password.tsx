import { createFileRoute } from "@tanstack/react-router";
import ResetPassword from "@/views/ResetPassword";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/reset-password")({
  head: () => pageHead("Choose a new password", "Set a new password for your Biomira account."),
  component: ResetPassword,
});
