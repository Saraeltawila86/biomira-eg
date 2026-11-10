import { useNavigate } from "@/lib/router";
import { ChevronLeft } from "lucide-react";
import Logo from "./Logo";

export default function TopBar({ showBack = false, right = null, version = null }) {
  const navigate = useNavigate();
  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-100">
      <div className="flex items-center justify-between px-4 h-14">
        <div className="flex items-center gap-2">
          {showBack && (
            <button onClick={() => navigate(-1)} className="p-1 -ml-1 text-slate-600">
              <ChevronLeft className="w-6 h-6" />
            </button>
          )}
          <Logo />
          {version && <span className="text-xs text-slate-400 ms-2">{version}</span>}
        </div>
        <div className="flex items-center gap-3">
          {right}
        </div>
      </div>
    </header>
  );
}