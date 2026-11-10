import { createFileRoute } from "@tanstack/react-router";
import EnterResults from "@/views/EnterResults";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/add/")({
  head: () => pageHead("Add results", "Add lab results by scanning a report, uploading a file or typing them in."),
  component: EnterResults,
});
