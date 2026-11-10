import { useState, useEffect } from "react";
import { X } from "lucide-react";
import { api } from "@/api/client";
import { useI18n } from "@/lib/i18n";
import { useToast } from "@/components/ui/use-toast";

export default function ScheduleTestSheet({ open, onClose, onSaved }) {
  const { t } = useI18n();
  const { toast } = useToast();
  const [markers, setMarkers] = useState([]);
  const [markerId, setMarkerId] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("08:00");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      api.entities.Marker.list("display_order", 50).then(m => {
        setMarkers(m);
        if (m.length && !markerId) setMarkerId(m[0].id);
      });
      setDate(new Date().toISOString().slice(0, 10));
      setTime("08:00");
    }
  }, [open]);

  if (!open) return null;

  const selectedMarker = markers.find(m => m.id === markerId);

  const save = async () => {
    if (!markerId || !date) return;
    setSaving(true);
    try {
      await api.entities.TestReminder.create({
        marker_name: selectedMarker?.name || "Blood Test",
        test_date: date,
        test_time: time,
        status: "UPCOMING",
        status_label: "Upcoming"
      });
      toast({ title: t("schedule.saved"), description: t("schedule.savedDesc") });
      onSaved?.();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full max-w-[430px] bg-white rounded-t-3xl pb-5">
        <div className="px-5 pt-5 pb-3 border-b border-slate-100">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-slate-900">{t("schedule.title")}</h2>
            <button onClick={onClose} className="p-1 text-slate-400"><X className="w-5 h-5" /></button>
          </div>
        </div>
        <div className="px-5 py-5 space-y-4">
          <div>
            <label className="text-sm font-medium text-slate-700">{t("schedule.marker")}</label>
            <div className="relative mt-1.5">
              <select value={markerId} onChange={e => setMarkerId(e.target.value)}
                className="w-full appearance-none px-4 py-3 pr-10 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 bg-white">
                {markers.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700">{t("schedule.date")}</label>
            <input type="date" value={date} onChange={e => setDate(e.target.value)}
              className="w-full mt-1.5 px-4 py-3 rounded-xl border border-slate-200 text-sm font-medium text-slate-700" />
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700">{t("schedule.time")}</label>
            <input type="time" value={time} onChange={e => setTime(e.target.value)}
              className="w-full mt-1.5 px-4 py-3 rounded-xl border border-slate-200 text-sm font-medium text-slate-700" />
          </div>
        </div>
        <div className="px-5 flex gap-2">
          <button onClick={onClose} className="flex-1 py-3 rounded-xl border border-slate-200 text-slate-600 font-medium text-sm">{t("schedule.cancel")}</button>
          <button onClick={save} disabled={saving || !date || !markerId}
            className="flex-1 py-3 rounded-xl bg-primary text-white font-semibold text-sm disabled:opacity-50">{t("schedule.save")}</button>
        </div>
      </div>
    </div>
  );
}