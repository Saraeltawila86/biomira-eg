import { ChevronLeft, ChevronRight } from "lucide-react";
import MockTopBar from "../MockTopBar";
import MockNav from "../MockNav";

const WEEK = ["S", "M", "T", "W", "T", "F", "S"];
// November 2026 starts on a Sunday: 30 days, marked on 12 and 25.
const DAYS = Array.from({ length: 30 }, (_, i) => i + 1);
const MARKED = [12, 25];
const TODAY = 10;

const UPCOMING = [
  { date: "12 Nov", marker: "Vitamin D & Lipid panel", time: "09:00" },
  { date: "25 Nov", marker: "Follow-up: LDL Cholesterol", time: "11:30" },
  { date: "02 Dec", marker: "Vitamin B12 & Ferritin", time: "08:30" },
];

export default function CalendarScreen() {
  return (
    <div className="flex h-full flex-col">
      <MockTopBar />
      <div className="flex-1 overflow-hidden px-3.5 pt-3">
        <div className="flex items-center justify-between">
          <h1 className="text-[17px] font-bold tracking-tight text-slate-900">November 2026</h1>
          <div className="flex items-center gap-1.5">
            <span className="flex h-6 w-6 items-center justify-center rounded-full border border-slate-200">
              <ChevronLeft className="h-3 w-3 text-slate-500" />
            </span>
            <span className="flex h-6 w-6 items-center justify-center rounded-full border border-slate-200">
              <ChevronRight className="h-3 w-3 text-slate-500" />
            </span>
          </div>
        </div>

        <div className="mt-2.5 rounded-2xl border border-slate-100 bg-white p-2.5">
          <div className="grid grid-cols-7 gap-y-1">
            {WEEK.map((d, i) => (
              <p key={i} className="text-center text-[8px] font-semibold text-slate-400">
                {d}
              </p>
            ))}
            {DAYS.map((d) => {
              const today = d === TODAY;
              const marked = MARKED.includes(d);
              return (
                <div key={d} className="flex flex-col items-center py-[3px]">
                  <span
                    className={`flex h-[19px] w-[19px] items-center justify-center rounded-full text-[8.5px] font-medium ${
                      today ? "bg-primary text-white" : "text-slate-600"
                    }`}
                  >
                    {d}
                  </span>
                  <span
                    className={`mt-[2px] h-[3px] w-[3px] rounded-full ${
                      marked ? "bg-rose-500" : "bg-transparent"
                    }`}
                  />
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-2.5 flex items-center justify-between">
          <p className="text-[11px] font-semibold text-slate-900">Upcoming tests</p>
          <span className="rounded-full bg-primary px-2.5 py-1 text-[8.5px] font-semibold text-white">
            + Schedule test
          </span>
        </div>

        <div className="mt-1.5 space-y-1.5">
          {UPCOMING.map((u) => (
            <div
              key={u.date}
              className="flex items-center gap-2.5 rounded-xl border border-slate-100 bg-white p-2.5"
            >
              <div className="flex h-8 w-8 flex-col items-center justify-center rounded-lg bg-teal-50">
                <span className="text-[7px] font-semibold uppercase text-primary">Nov</span>
                <span className="text-[10px] font-bold leading-none text-primary">
                  {u.date.split(" ")[0]}
                </span>
              </div>
              <div className="flex-1">
                <p className="text-[10px] font-semibold text-slate-900">{u.marker}</p>
                <p className="text-[8.5px] text-slate-400">Reminder set for {u.time}</p>
              </div>
              <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
            </div>
          ))}
        </div>

        <div className="mt-2.5 rounded-xl bg-slate-50 px-2.5 py-2">
          <p className="text-[8.5px] leading-relaxed text-slate-500">
            Notifications and a short tone fire at the scheduled time while the app is open. Red dots
            mark days with a test.
          </p>
        </div>
      </div>
      <MockNav active="/calendar" />
    </div>
  );
}