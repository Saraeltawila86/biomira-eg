import { createFileRoute } from "@tanstack/react-router";
import Login from "@/views/Login";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/login")({
  head: () => pageHead("Sign in to BioMira", "Sign in to your BioMira account to see your lab results, trends and health insights."),
  component: Login,
});
