import { Image } from "@/components/ui/image";
import { BRAND_LOGO_URL } from "@/lib/brandAssets";
import PulseLogo from "./PulseLogo";

// Brand lockup used across the app: symbol + wordmark, no tagline.
export default function Logo({ showText = true, size = 36 }) {
  if (!showText) return <PulseLogo size={size} />;
  return (
    <div style={{ height: size, width: Math.round(size * 3.84) }}>
      <Image
        src={BRAND_LOGO_URL}
        alt="Biomira"
        fittingType="fit"
        originWidth={1738}
        originHeight={452}
        className="w-full h-full select-none"
        draggable={false}
      />
    </div>
  );
}
