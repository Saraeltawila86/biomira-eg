import { createFileRoute } from "@tanstack/react-router";
import MarkerDetail from "@/views/MarkerDetail";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/marker/$id")({
  head: () => pageHead("Marker details", "Results, trend and reference range for one health marker."),
  component: MarkerDetail,
});
