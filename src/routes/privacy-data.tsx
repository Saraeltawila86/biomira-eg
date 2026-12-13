import { createFileRoute } from "@tanstack/react-router";
import PrivacyData from "@/views/PrivacyData";
import RequireAuth from "@/components/RequireAuth";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/privacy-data")({
  head: () => pageHead("Privacy & Consents", "Manage your Biomira consents, download your data or delete your account.", "/privacy-data"),
  component: () => (
    <RequireAuth>
      <PrivacyData />
    </RequireAuth>
  ),
});
