import { Image } from "@/components/ui/image";
import { BRAND_ICON_URL } from "@/lib/brandAssets";

// Biomira square app icon — the colourful ribbon on its navy tile.
export const APP_ICON_URL = BRAND_ICON_URL;

export default function PulseLogo({ size = 34 }) {
  return (
    <div style={{ width: size, height: size }} aria-hidden="true">
      <Image
        src={APP_ICON_URL}
        alt=""
        fittingType="fit"
        originWidth={1420}
        originHeight={1108}
        className="w-full h-full select-none"
        draggable={false}
      />
    </div>
  );
}