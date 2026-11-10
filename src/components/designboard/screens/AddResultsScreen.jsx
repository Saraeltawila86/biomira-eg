import { Camera, FlaskConical, PencilLine, Upload } from "lucide-react";
import MockTopBar from "../MockTopBar";

const METHODS = [
  {
    Icon: PencilLine,
    title: "Manual entry",
    body: "Type a value and pick the marker",
    tint: "bg-teal-50 text-primary",
  },
  {
    Icon: Camera,
    title: "Camera scan",
    body: "Photograph a paper report",
    tint: "bg-indigo-50 text-indigo-500",
  },
  {
    Icon: Upload,
    title: "Upload report",
    body: "PDF, image, Word or Excel",
    tint: "bg-amber-50 text-amber-500",
  },
  {
    Icon: FlaskConical,
    title: "Lab sync",
    body: "Automatic results from your lab",
    tint: "bg-slate-100 text-slate-400",
  },
];

export default function AddResultsScreen() {
  return (
    <div className="flex h-full flex-col">
      <MockTopBar back title="Add results" right={<span />} />
      <div className="flex-1 overflow-hidden px-3.5 pt-3">
        <h1 className="text-[17px] font-bold tracking-tight text-slate-900">How would you like to add?</h1>
        <p className="mt-1 text-[9.5px] leading-relaxed text-slate-500">
          Every method reads the reference range from your report and keeps the same status logic.
        </p>

        <div className="mt-3 grid grid-cols-2 gap-2">
          {METHODS.map(({ Icon, title, body, tint }) => (
            <div
              key={title}
              className="rounded-2xl border border-slate-100 bg-white p-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
            >
              <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${tint}`}>
                <Icon className="h-4 w-4" />
              </span>
              <p className="mt-2.5 text-[11px] font-semibold text-slate-900">{title}</p>
              <p className="mt-0.5 text-[8.5px] leading-snug text-slate-400">{body}</p>
            </div>
          ))}
        </div>

        <div className="mt-3 rounded-2xl bg-slate-900 p-3">
          <p className="text-[10px] font-semibold text-white">Tip: one photo is enough</p>
          <p className="mt-1 text-[8.5px] leading-relaxed text-white/60">
            The whole page is read at once: values, units and the printed reference bands, in English
            or Arabic. You review everything before it is saved.
          </p>
          <div className="mt-2.5 flex gap-1.5">
            <span className="rounded-full bg-white/10 px-2 py-[3px] text-[8px] font-medium text-white/80">
              Handwriting supported
            </span>
            <span className="rounded-full bg-white/10 px-2 py-[3px] text-[8px] font-medium text-white/80">
              Uncertain values flagged
            </span>
          </div>
        </div>

        <div className="mt-3 rounded-xl border border-slate-100 bg-white p-2.5">
          <p className="text-[9px] font-semibold text-slate-900">Recently added</p>
          <div className="mt-1.5 flex items-center justify-between">
            <p className="text-[9px] text-slate-500">Cairo Lab report · 12 Nov 2026</p>
            <span className="rounded-full bg-emerald-50 px-2 py-[3px] text-[8px] font-semibold text-emerald-700">
              9 results
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between border-t border-slate-100 pt-1.5">
            <p className="text-[9px] text-slate-500">Manual entry · 08 Jul 2026</p>
            <span className="rounded-full bg-slate-100 px-2 py-[3px] text-[8px] font-semibold text-slate-600">
              1 result
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}