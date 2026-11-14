import { BRAND_LOGO_URL } from "@/lib/brandAssets";

// Brand lockup used inside the design board mockups and the board header.
export default function BrandMark({ className = "h-10", src = BRAND_LOGO_URL }) {
  return (
    <img src={BRAND_LOGO_URL} alt="Biomira" className="h-10 w-auto object-contain" style={{ objectFit: "contain" }} />
  );
}
