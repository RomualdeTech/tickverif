import type { Metadata } from "next";
import type { Dictionary } from "@/i18n/get-dictionary";
import { getIntlLocale, LOCALES, type Locale } from "@/i18n/locales";

export const SITE_NAME = "COUPKET";

/** Builds localized page, Open Graph, and Twitter Card metadata for social link previews. */
export function buildLocaleMetadata(
  locale: Locale,
  dict: Dictionary,
): Metadata {
  const ogLocale = getIntlLocale(locale).replace("-", "_");
  const alternateLanguages = Object.fromEntries(
    LOCALES.map((item) => [item.code, `/${item.code}`]),
  );

  return {
    title: dict.meta.title,
    description: dict.meta.description,
    applicationName: SITE_NAME,
    alternates: {
      canonical: `/${locale}`,
      languages: alternateLanguages,
    },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title: dict.meta.title,
      description: dict.meta.description,
      url: `/${locale}`,
      locale: ogLocale,
    },
    twitter: {
      card: "summary_large_image",
      title: dict.meta.title,
      description: dict.meta.description,
    },
  };
}
