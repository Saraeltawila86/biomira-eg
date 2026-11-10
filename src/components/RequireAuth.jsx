import { Navigate, Outlet, useLocation } from "@/lib/router";
import { useAuth } from "@/lib/AuthContext";

/**
 * Guards the screens that store a user's own data (document uploads, manual
 * results). Browsing is open to anonymous visitors; the moment one of them
 * starts an upload we send them to sign in and come straight back here.
 */
export default function RequireAuth({ children }) {
  const { isAuthenticated, isLoadingAuth, authChecked } = useAuth();
  const location = useLocation();

  if (isLoadingAuth || !authChecked) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    const returnTo = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?returnTo=${returnTo}`} replace />;
  }

  return children ?? <Outlet />;
}