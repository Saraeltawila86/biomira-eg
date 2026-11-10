import { createFileRoute } from "@tanstack/react-router";
import ScanResults from "@/views/ScanResults";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/add/scan")({
  head: () => pageHead("Scan a report", "Scan or upload a lab report and let AI read every result."),
  component: ScanResults,
});
