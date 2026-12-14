import {
  OG_IMAGE_CONTENT_TYPE,
  renderBrandSquareIcon,
} from "@/lib/og-image";

export const size = { width: 180, height: 180 };
export const contentType = OG_IMAGE_CONTENT_TYPE;

export default function AppleIcon() {
  return renderBrandSquareIcon(180);
}
