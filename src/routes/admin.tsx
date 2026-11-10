import { createFileRoute } from "@tanstack/react-router";
import ProtectedRoute from "@/components/ProtectedRoute";
import AdminGuard from "@/components/admin/AdminGuard";
import AdminLayout from "@/views/admin/AdminLayout";
import { Navigate } from "@/lib/router";

// Admin portal: signed-in app admins or listed administrators only. Every
// portal action is re-checked on the server.
export const Route = createFileRoute("/admin")({
  component: AdminRoot,
});

function AdminRoot() {
  return (
    <ProtectedRoute unauthenticatedElement={<Navigate to="/login?returnTo=%2Fadmin" replace />}>
      <AdminGuard>
        <AdminLayout />
      </AdminGuard>
    </ProtectedRoute>
  );
}
