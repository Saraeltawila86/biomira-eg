import { FileText, Upload } from "lucide-react";
import MockTopBar from "../MockTopBar";
import MockNav from "../MockNav";

const REPORTS = [
  { name: "Comprehensive panel · Cairo Lab", date: "12 Nov 2026", count: 9, size: "1.2 MB" },
  { name: "Lipid profile · Alfa Lab", date: "08 Jul 2026", count: 5, size: "640 KB" },
  { name: "Vitamin panel · Alfa Lab", date: "11 May 2026", count: 4, size: "480 KB" },
];

export default function ReportsScreen() {
  return (
    <div className="flex h-full flex-col">
      <MockTopBar />
      <div className="flex-1 overflow-hidden px-3.5 pt-3">
        <h1 className="text-[17px] font-bold tracking-tight text-slate-900">My reports</h1>
        <p className="mt-0.5 text-[9.5px] text-slate-400">2 documents · stored privately</p>

        <div className="mt-2.5 space-y-2">
          {REPORTS.map((r) => (
            <div key={r.name} className="rounded-xl border border-slate-100 bg-white p-2.5">
              <div className="flex items-start gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50">
                  <FileText className="h-4 w-4 text-primary" />
                </span>
                <div className="flex-1">
                  <p className="text-[10.5px] font-semibold leading-snug text-slate-900">{r.name}</p>
                  <p className="mt-0.5 text-[8.5px] text-slate-400">
                    {r.date} · {r.size}
                  </p>
                </div>
                <span className="rounded-full bg-emerald-50 px-2 py-[3px] text-[8px] font-semibold text-emerald-700">
                  {r.count} results
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-1.5">
                <p className="text-[8.5px] text-slate-400">Opened with a secure, expiring link</p>
                <p className="text-[9px] font-semibold text-primary">Open ›</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-2.5 flex items-center gap-2.5 rounded-xl border border-dashed border-slate-300 bg-white px-2.5 py-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100">
            <Upload className="h-4 w-4 text-slate-400" />
          </span>
          <div>
            <p className="text-[10px] font-semibold text-slate-900">Upload another report</p>
            <p className="text-[8.5px] text-slate-400">Values, ranges and units are read for you</p>
          </div>
        </div>

        <div className="mt-2.5 rounded-2xl bg-slate-900 p-3">
          <p className="text-[10px] font-semibold text-white">Doctor report</p>
          <p className="mt-1 text-[8.5px] leading-relaxed text-white/60">
            A print-ready summary of the last 12 months: every marker, its reference limits and its
            status, grouped by category.
          </p>
          <div className="mt-2 flex h-7 w-28 items-center justify-center rounded-lg bg-primary text-[9px] font-semibold text-white">
            Download PDF
          </div>
        </div>
      </div>
      <MockNav active="/history" />
    </div>
  );
}