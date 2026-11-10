import { Bell, ChevronLeft } from "lucide-react";
import BrandMark from "./BrandMark";

// In-app header, mirroring the live TopBar (logo + optional back + right slot).
export default function MockTopBar({ back = false, title = null, right = null }) {
  return (
    <div className="flex h-11 shrink-0 items-center justify-between border-b border-slate-100 px-4">
      <div className="flex items-center gap-1.5">
        {back && <ChevronLeft className="h-4 w-4 text-slate-500" />}
        {title ? (
          <span className="text-[13px] font-semibold text-slate-900">{title}</span>
        ) : (
          <BrandMark className="h-[18px]" />
        )}
      </div>
      {right ?? <Bell className="h-[15px] w-[15px] text-slate-400" />}
    </div>
  );
}