import { BRAND_LOGO_URL } from "@/lib/brandAssets";

// Brand lockup used inside the design board mockups and the board header.
export default function BrandMark({ className = "h-6", src = BRAND_LOGO_URL }) {
  return (
    <img
      src={src}
      alt="BioMira"
      crossOrigin="anonymous"
      className={className}
      style={{ objectFit: "contain" }}
    />
  );
}