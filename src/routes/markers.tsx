import { createFileRoute } from "@tanstack/react-router";
import MarkerList from "@/views/MarkerList";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/markers")({
  head: () => pageHead("Health markers", "Every health marker BioMira tracks, with your latest status."),
  component: MarkerList,
});
