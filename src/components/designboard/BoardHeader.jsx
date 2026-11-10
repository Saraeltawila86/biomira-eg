import { BRAND_LOGO_FULL_URL } from "@/lib/brandAssets";
import BrandMark from "./BrandMark";

export default function BoardHeader() {
  return (
    <div className="flex items-start justify-between px-[95px] pt-[64px]">
      <div>
        <BrandMark className="h-[92px]" src={BRAND_LOGO_FULL_URL} />
        <h1 className="mt-7 text-[54px] font-bold leading-[1.05] tracking-tight text-slate-900">
          Biomira
          <span className="font-medium text-slate-400"> — full product UI</span>
        </h1>
        <p className="mt-4 max-w-[1250px] text-[19px] leading-relaxed text-slate-500">
          Ten core screens in the current Biomira design system: soft white cards on a light canvas,
          teal accent, navy data cards, Poppins type and the three-level status language used
          everywhere in the app.
        </p>
      </div>
      <div className="text-right">
        <p className="text-[15px] font-semibold uppercase tracking-[0.18em] text-primary">
          Design board
        </p>
        <p className="mt-2 text-[15px] text-slate-400">Version 1.0 · 10 Nov 2026</p>
        <p className="text-[15px] text-slate-400">2400 × 2340 px board</p>
      </div>
    </div>
  );
}