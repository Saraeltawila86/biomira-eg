import { createFileRoute } from "@tanstack/react-router";
import ForgotPassword from "@/views/ForgotPassword";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/forgot-password")({
  head: () => pageHead("Reset your Biomira password", "Get a secure link to set a new Biomira password."),
  component: ForgotPassword,
});
