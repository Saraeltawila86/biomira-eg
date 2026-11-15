import { useEffect } from "react";
import { useNavigate } from "@/lib/router";
import { Image } from "@/components/ui/image";
import { BRAND_LOGO_FULL_URL } from "@/lib/brandAssets";

export default function Welcome() {
  const navigate = useNavigate();

  useEffect(() => {
    const navTimer = setTimeout(() => navigate("/"), 2200);
    return () => clearTimeout(navTimer);
  }, [navigate]);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-white px-8">
      <div
        className="w-full max-w-[320px]"
        style={{ animation: "splash-logo-in 0.8s cubic-bezier(0.2,0.75,0.25,1) both" }}
      >
        <Image
          src={BRAND_LOGO_FULL_URL}
          alt="Biomira — Your Health in Perspective"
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