import { useEffect, useState } from "react";
import { Image } from "@/components/ui/image";
import { BRAND_LOGO_FULL_URL } from "@/lib/brandAssets";

export default function SplashScreen({ onComplete }) {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const fadeTimer = setTimeout(() => setFading(true), 1300);
    const doneTimer = setTimeout(() => onComplete(), 1800);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, [onComplete]);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-white px-8"
      style={{ opacity: fading ? 0 : 1, transition: "opacity 500ms ease-out" }}
    >
      <div
        className="w-full max-w-[300px]"
        style={{ animation: "splash-logo-in 0.7s cubic-bezier(0.2,0.75,0.25,1) both" }}
      >
        <Image
          src={BRAND_LOGO_FULL_URL}
          alt="BioMira — Your Health in Perspective"
          fittingType="fit"
          originWidth={1920}
          originHeight={641}
          className="w-full h-full select-none"
          draggable={false}
        />
      </div>
    </div>
  );
}