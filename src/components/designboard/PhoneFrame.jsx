// Device frame for one screen of the board. Fixed size so every phone lines up.
export default function PhoneFrame({ children, label }) {
  return (
    <div className="shrink-0" style={{ width: 410 }}>
      <div className="rounded-[46px] bg-slate-900 p-[10px] shadow-[0_26px_55px_-22px_rgba(15,23,42,0.5)]">
        <div
          className="relative overflow-hidden rounded-[38px] bg-white"
          style={{ width: 390, height: 732 }}
        >
          <div className="flex items-center justify-between px-6 pb-1 pt-2.5 text-[10px] font-semibold text-slate-900">
            <span>9:41</span>
            <div className="flex items-center gap-1">
              <span className="h-[7px] w-[7px] rounded-full bg-slate-800" />
              <span className="h-[7px] w-2 rounded-[2px] bg-slate-800" />
              <span className="h-[7px] w-4 rounded-[2px] bg-slate-800" />
            </div>
          </div>
          {children}
        </div>
      </div>
      {label && (
        <p className="mt-4 text-center text-[15px] font-semibold tracking-tight text-slate-500">
          {label}
        </p>
      )}
    </div>
  );
}