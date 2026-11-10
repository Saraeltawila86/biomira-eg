import { useEffect, useState } from "react";
import { Monitor, Tablet, Smartphone, Rocket, RotateCcw, RefreshCw } from "lucide-react";
import PageHeader from "@/components/admin/PageHeader";
import Panel from "@/components/admin/Panel";
import { useToast } from "@/components/ui/use-toast";
import { useAdminDraft } from "@/lib/AdminDraftContext";
import { PREVIEW_FLAG_KEY, PREVIEW_DRAFT_KEY } from "@/lib/AppConfigContext";

const DEVICES = {
  desktop: { label: "Desktop", width: 1280, scale: 0.52, Icon: Monitor },
  tablet: { label: "Tablet", width: 768, scale: 0.8, Icon: Tablet },
  mobile: { label: "Mobile", width: 390, scale: 1, Icon: Smartphone }
};

const FRAME_HEIGHT = 900;

export default function AdminPreview() {
  const { draft, publish, discard, unpublished, lastPublished } = useAdminDraft();
  const { toast } = useToast();
  const [device, setDevice] = useState("mobile");
  const [nonce, setNonce] = useState(0);
  const [busy, setBusy] = useState(false);

  const draftJson = JSON.stringify(draft || {});

  // Let the embedded app know it should render the unpublished draft.
  useEffect(() => {
    sessionStorage.setItem(PREVIEW_FLAG_KEY, "1");
    return () => sessionStorage.removeItem(PREVIEW_FLAG_KEY);
  }, []);

  useEffect(() => {
    localStorage.setItem(PREVIEW_DRAFT_KEY, draftJson);
    const timer = setTimeout(() => setNonce((value) => value + 1), 800);
    return () => clearTimeout(timer);
  }, [draftJson]);

  const publishNow = async () => {
    setBusy(true);
    try {
      await publish();
      toast({ title: "Published", description: "Every user sees the new design immediately." });
    } catch (error) {
      toast({ title: "Could not publish", description: error.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const discardNow = async () => {
    setBusy(true);
    try {
      await discard();
      toast({ title: "Draft discarded", description: "The draft now matches the published version." });
    } catch (error) {
      toast({ title: "Could not discard", description: error.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const active = DEVICES[device];

  return (
    <>
      <PageHeader title="Preview & Publish" subtitle="Draft changes stay private until you publish">
        <button
          onClick={discardNow}
          disabled={busy}
          className="inline-flex items-center gap-2 h-9 px-3 rounded-lg border border-slate-200 text-sm text-slate-600 disabled:opacity-40"
        >
          <RotateCcw className="w-4 h-4" /> Discard draft
        </button>
        <button
          onClick={publishNow}
          disabled={busy || !draft}
          className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-[#00B2A4] text-[#04211f] text-sm font-semibold disabled:opacity-50"
        >
          <Rocket className="w-4 h-4" /> Publish
        </button>
      </PageHeader>

      <div className="p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {Object.entries(DEVICES).map(([key, value]) => (
            <button
              key={key}
              onClick={() => setDevice(key)}
              className={`inline-flex items-center gap-2 h-9 px-3 rounded-lg border text-sm ${
                device === key
                  ? "border-[#0B172E] bg-[#0B172E] text-white"
                  : "border-slate-200 bg-white text-slate-600"
              }`}
            >
              <value.Icon className="w-4 h-4" /> {value.label}
            </button>
          ))}
          <button
            onClick={() => setNonce((value) => value + 1)}
            className="inline-flex items-center gap-2 h-9 px-3 rounded-lg border border-slate-200 bg-white text-sm text-slate-600"
          >
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
          <span
            className={`ms-auto text-xs font-semibold px-2.5 py-1 rounded-full ${
              unpublished ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"
            }`}
          >
            {unpublished ? "Unpublished changes" : "Draft is published"}
          </span>
        </div>

        <Panel
          title="Live preview"
          subtitle={`${active.label} · ${active.width}px wide · showing draft changes`}
        >
          <div className="overflow-x-auto">
            <div
              className="mx-auto bg-slate-100 rounded-xl overflow-hidden border border-slate-200"
              style={{ width: active.width * active.scale, height: FRAME_HEIGHT * active.scale }}
            >
              <iframe
                key={`${device}-${nonce}`}
                src="/?admin_preview=1"
                title="Application preview"
                className="border-0 bg-white"
                style={{
                  width: active.width,
                  height: FRAME_HEIGHT,
                  transform: `scale(${active.scale})`,
                  transformOrigin: "top left"
                }}
              />
            </div>
          </div>
          <p className="text-xs text-slate-400 mt-3">
            The preview is the real application rendered with your draft. Sign-in state and data are unchanged.
            {lastPublished ? ` Last published ${new Date(lastPublished).toLocaleString()}.` : ""}
          </p>
        </Panel>
      </div>
    </>
  );
}