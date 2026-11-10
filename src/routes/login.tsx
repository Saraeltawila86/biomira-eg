import { createFileRoute } from "@tanstack/react-router";
import Login from "@/views/Login";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/login")({
  head: () => pageHead("Log in", "Log in to Biomira to see your lab results, trends and health insights."),
  component: Login,
});
