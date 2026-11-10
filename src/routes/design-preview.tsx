import { createFileRoute } from "@tanstack/react-router";
import DesignBoard from "@/views/DesignBoard";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/design-preview")({
  head: () => pageHead("Design board", "Preview of the Biomira app screens and visual language."),
  component: DesignBoard,
});
