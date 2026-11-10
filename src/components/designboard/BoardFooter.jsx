const SWATCHES = [
  { hex: "#00B2A4", name: "Primary teal" },
  { hex: "#0E3968", name: "Navy" },
  { hex: "#F1F5F9", name: "Canvas" },
  { hex: "#FFFFFF", name: "Card" },
  { hex: "#059669", name: "Normal" },
  { hex: "#D97706", name: "Slightly outside" },
  { hex: "#E11D48", name: "Needs attention" },
];

export default function BoardFooter() {
  return (
    <div className="mx-[95px] mt-10 flex items-end justify-between border-t border-slate-300 pt-6">
      <div className="flex items-center gap-6">
        {SWATCHES.map(({ hex, name }) => (
          <div key={hex} className="flex items-center gap-2">
            <span
              className="h-6 w-6 rounded-md border border-slate-200"
              style={{ backgroundColor: hex }}
            />
            <div>
              <p className="text-[11px] font-semibold text-slate-700">{name}</p>
              <p className="text-[10px] text-slate-400">{hex}</p>
            </div>
          </div>
        ))}
        <div className="ml-2 border-l border-slate-300 pl-6">
          <p className="text-[11px] font-semibold text-slate-700">Typeface</p>
          <p className="text-[10px] text-slate-400">Poppins · 400 / 500 / 600 / 700</p>
        </div>
      </div>
      <p className="text-[11px] text-slate-400">
        Screens captured from the live app · sample patient data · insta-health-flow.api.app
      </p>
    </div>
  );
}