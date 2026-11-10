import { createFileRoute, Outlet } from "@tanstack/react-router";
import RequireAuth from "@/components/RequireAuth";
import SubscriptionGate from "@/components/SubscriptionGate";

// Sign-in required: these screens store a document or personal results.
export const Route = createFileRoute("/add")({
  component: AddLayout,
});

function AddLayout() {
  return (
    <RequireAuth>
      <SubscriptionGate>
        <Outlet />
      </SubscriptionGate>
    </RequireAuth>
  );
}
