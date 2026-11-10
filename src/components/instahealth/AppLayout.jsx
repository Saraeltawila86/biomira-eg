import { useRef } from "react";
import { useLocation, useNavigate } from "@/lib/router";
import BottomNav from "./BottomNav";
import ReminderNotifier from "./ReminderNotifier";

// Pages you can swipe between, in bottom-nav order (the center "add" action is skipped).
const SWIPE_PAGES = ["/", "/history", "/calendar", "/ai-insights"];

// Don't hijack swipes that happen inside a horizontally scrollable area
// (e.g. the DoctorReport carousel, Recent Changes) — let it scroll instead.
function isInsideHorizontalScroll(el) {
  let node = el;
  while (node && node !== document.body) {
    const style = window.getComputedStyle(node);
    if ((style.overflowX === "auto" || style.overflowX === "scroll") && node.scrollWidth > node.clientWidth + 1) {
      return true;
    }
    node = node.parentElement;
  }
  return false;
}

export default function AppLayout({ children, nav = true }) {
  const location = useLocation();
  const navigate = useNavigate();
  const touch = useRef(null);

  const onTouchStart = (e) => {
    const t = e.touches[0];
    touch.current = { x: t.clientX, y: t.clientY, target: e.target };
  };

  const onTouchEnd = (e) => {
    if (!touch.current) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touch.current.x;
    const dy = t.clientY - touch.current.y;
    const startTarget = touch.current.target;
    touch.current = null;
    // Only clear horizontal swipes
    if (Math.abs(dx) < 60 || Math.abs(dx) <= Math.abs(dy)) return;
    if (isInsideHorizontalScroll(startTarget)) return;
    const idx = SWIPE_PAGES.indexOf(location.pathname);
    if (idx === -1) return;
    const nextIdx = dx < 0 ? idx + 1 : idx - 1;
    if (nextIdx < 0 || nextIdx >= SWIPE_PAGES.length) return;
    navigate(SWIPE_PAGES[nextIdx]);
  };

  return (
    <div className="min-h-screen w-full flex justify-center bg-slate-300">
      <div
        className="relative w-full max-w-[430px] bg-background min-h-screen flex flex-col shadow-xl"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        <ReminderNotifier />
        <div className="flex-1 flex flex-col">
          {children}
        </div>
        {nav && <div className="h-20" />}
        {nav && <BottomNav />}
      </div>
    </div>
  );
}