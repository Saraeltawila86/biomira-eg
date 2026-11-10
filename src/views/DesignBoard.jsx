import { useRef, useState } from "react";
import html2canvas from "html2canvas-pro";
import { Download, Image as ImageIcon, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import BoardHeader from "@/components/designboard/BoardHeader";
import BoardFooter from "@/components/designboard/BoardFooter";
import PhoneFrame from "@/components/designboard/PhoneFrame";
import DashboardScreen from "@/components/designboard/screens/DashboardScreen";
import HistoryScreen from "@/components/designboard/screens/HistoryScreen";
import MarkerDetailScreen from "@/components/designboard/screens/MarkerDetailScreen";
import ScanReviewScreen from "@/components/designboard/screens/ScanReviewScreen";
import InsightsScreen from "@/components/designboard/screens/InsightsScreen";
import AddResultsScreen from "@/components/designboard/screens/AddResultsScreen";
import CalendarScreen from "@/components/designboard/screens/CalendarScreen";
import ReportsScreen from "@/components/designboard/screens/ReportsScreen";
import SettingsScreen from "@/components/designboard/screens/SettingsScreen";
import PlansScreen from "@/components/designboard/screens/PlansScreen";

const BOARD_WIDTH = 2400;
const BOARD_HEIGHT = 2160;
const PREVIEW_SCALE = 0.45;
// Phones cap canvas size; keep full 2× detail on desktop, a lighter render on mobile.
const EXPORT_SCALE = typeof window !== "undefined" && window.innerWidth < 640 ? 1.4 : 2;

const ROW_ONE = [
  { label: "Dashboard", Screen: DashboardScreen },
  { label: "History & analytics", Screen: HistoryScreen },
  { label: "Marker detail", Screen: MarkerDetailScreen },
  { label: "Scan review", Screen: ScanReviewScreen },
  { label: "AI insights", Screen: InsightsScreen },
];

const ROW_TWO = [
  { label: "Add results", Screen: AddResultsScreen },
  { label: "Testing calendar", Screen: CalendarScreen },
  { label: "My reports", Screen: ReportsScreen },
  { label: "Settings", Screen: SettingsScreen },
  { label: "Subscription plans", Screen: PlansScreen },
];

export default function DesignBoard() {
  const boardRef = useRef(null);
  const { toast } = useToast();
  const [exporting, setExporting] = useState(null);

  const download = async (format) => {
    if (exporting || !boardRef.current) return;
    setExporting(format);
    // Let React paint the board at full size before rasterising it.
    await new Promise((resolve) => setTimeout(resolve, 250));
    try {
      const canvas = await html2canvas(boardRef.current, {
        scale: EXPORT_SCALE,
        backgroundColor: "#F1F5F9",
        useCORS: true,
        logging: false,
      });
      const url = canvas.toDataURL(format === "jpg" ? "image/jpeg" : "image/png", 0.95);
      const link = document.createElement("a");
      link.href = url;
      link.download = `biomira-design-board.${format}`;
      link.click();
      toast({
        title: `Saved ${format.toUpperCase()} · ${canvas.width} × ${canvas.height} px`,
        description: "The file is in your downloads folder.",
      });
    } catch (error) {
      toast({
        title: "Could not save the image",
        description: "Please try the other format or a desktop browser.",
        variant: "destructive",
      });
    } finally {
      setExporting(null);
    }
  };

  const Screens = ({ row }) => (
    <div className="flex gap-10">
      {row.map(({ label, Screen }) => (
        <PhoneFrame key={label} label={label}>
          <Screen />
        </PhoneFrame>
      ))}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-200">
      <div className="sticky top-0 z-30 border-b border-slate-300 bg-white/95 px-5 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50">
              <ImageIcon className="h-4 w-4 text-primary" />
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-900">Product design board</p>
              <p className="text-xs text-slate-500">
                Ten screens of the current design · exports up to {BOARD_WIDTH * 2} px wide
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => download("jpg")} disabled={Boolean(exporting)}>
              {exporting === "jpg" ? <Loader2 className="h-4 w-4 animate-spin" /> : "Download JPG"}
            </Button>
            <Button onClick={() => download("png")} disabled={Boolean(exporting)}>
              {exporting === "png" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <Download className="h-4 w-4" /> Download PNG
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      <div
        className={
          exporting
            ? "fixed inset-0 z-40 overflow-hidden bg-slate-200"
            : "overflow-x-auto px-5 py-6"
        }
      >
        <div
          className="mx-auto"
          style={
            exporting
              ? undefined
              : { width: BOARD_WIDTH * PREVIEW_SCALE, height: BOARD_HEIGHT * PREVIEW_SCALE }
          }
        >
          <div
            style={
              exporting
                ? undefined
                : { transform: `scale(${PREVIEW_SCALE})`, transformOrigin: "top left" }
            }
          >
            <div
              ref={boardRef}
              className="flex flex-col justify-between bg-[#F1F5F9]"
              style={{ width: BOARD_WIDTH, height: BOARD_HEIGHT }}
            >
              <BoardHeader />
              <div className="space-y-10 px-[95px]">
                <Screens row={ROW_ONE} />
                <Screens row={ROW_TWO} />
              </div>
              <BoardFooter />
            </div>
          </div>
        </div>
      </div>

      {exporting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60">
          <div className="flex flex-col items-center gap-3 rounded-2xl bg-white px-8 py-6 shadow-2xl">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
            <p className="text-sm font-semibold text-slate-900">Rendering your image…</p>
            <p className="text-xs text-slate-500">
              {BOARD_WIDTH * EXPORT_SCALE} × {BOARD_HEIGHT * EXPORT_SCALE} px
            </p>
          </div>
        </div>
      )}
    </div>
  );
}