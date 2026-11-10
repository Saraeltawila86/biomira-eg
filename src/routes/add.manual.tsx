import { createFileRoute } from "@tanstack/react-router";
import ManualEntry from "@/views/ManualEntry";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/add/manual")({
  head: () => pageHead("Manual entry", "Type in a lab result and see its status instantly."),
  component: ManualEntry,
});
