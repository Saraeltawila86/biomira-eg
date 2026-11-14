import { createFileRoute } from "@tanstack/react-router";
import Register from "@/views/Register";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/register")({
  head: () => pageHead("Create your BioMira account", "Create a BioMira account to keep every lab result in one place and track your health markers."),
  component: Register,
});
