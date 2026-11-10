import { useEffect, useState } from "react";
import { Link, Outlet } from "@/lib/router";
import { ShieldAlert } from "lucide-react";
import { adminSession } from "@/lib/adminClient";

// Gate for every /admin screen: the signed-in user must be an app admin or be
// listed as an active administrator account. All portal writes are re-checked
// server-side by the adminApi function.
export default function AdminGuard({ children }) {
  const [state, setState] = useState({ loading: true, access: null, email: "" });

  useEffect(() => {
    adminSession()
      .then((data) => setState({ loading: false, access: data.access, email: data.email }))
      .catch(() => setState({ loading: false, access: null, email: "" }));
  }, []);

  if (state.loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F9FAFB]">
        <div className="w-9 h-9 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin" />
      </div>
    );
  }

  if (!state.access) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F9FAFB] px-6">
        <div className="max-w-md w-full bg-white rounded-xl border border-slate-200 p-8 text-center">
          <span className="inline-flex w-12 h-12 rounded-xl bg-rose-50 text-rose-600 items-center justify-center">
            <ShieldAlert className="w-6 h-6" />
          </span>
          <h1 className="mt-4 text-lg font-bold text-slate-900">Administrator access required</h1>
          <p className="mt-2 text-sm text-slate-500">
            {state.email
              ? `${state.email} isn't listed as an administrator for this app.`
              : "Sign in with an administrator account to open the portal."}
          </p>
          <Link
            to="/"
            className="inline-flex mt-6 px-4 py-2.5 rounded-lg bg-[#0B172E] text-white text-sm font-semibold"
          >
            Back to app
          </Link>
        </div>
      </div>
    );
  }

  return children ?? <Outlet />;
}