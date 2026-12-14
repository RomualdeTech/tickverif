import { DEFAULT_LOCALE, hasLocale } from "@/i18n/locales";
import {
  OG_IMAGE_CONTENT_TYPE,
  OG_IMAGE_SIZE,
  renderBrandOgImage,
} from "@/lib/og-image";

export const alt = "COUPKET — Vérification de coupons";
export const size = OG_IMAGE_SIZE;
export const contentType = OG_IMAGE_CONTENT_TYPE;

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  return renderBrandOgImage(hasLocale(lang) ? lang : DEFAULT_LOCALE);
}
