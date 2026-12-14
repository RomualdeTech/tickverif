import {
  OG_IMAGE_CONTENT_TYPE,
  OG_IMAGE_SIZE,
  renderBrandOgImage,
} from "@/lib/og-image";

export const alt = "COUPKET — Vérification de coupons";
export const size = OG_IMAGE_SIZE;
export const contentType = OG_IMAGE_CONTENT_TYPE;

export default function OpenGraphImage() {
  return renderBrandOgImage("fr");
}
