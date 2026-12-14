import type { Metadata } from "next";
import { Barlow, Barlow_Semi_Condensed, JetBrains_Mono } from "next/font/google";
import "@/app/globals.css";
import { DEFAULT_LOCALE, type Locale } from "@/i18n/locales";
import { SITE_NAME } from "@/lib/seo";
import { getSiteUrl } from "@/lib/site-url";

const barlow = Barlow({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  display: "swap",
  variable: "--font-barlow",
});

const barlowSemiCondensed = Barlow_Semi_Condensed({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  display: "swap",
  variable: "--font-barlow-condensed",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
  variable: "--font-jetbrains-mono",
});

export const sharedMetadata: Metadata = {
  metadataBase: getSiteUrl(),
  applicationName: SITE_NAME,
  title: "Coupket — Vérification de coupons",
  description:
    "Coupket, votre espace dédié aux coupons Transcash, PCS, Neosurf et PaysafeCard. Retrouvez les formats, les montants et les informations nécessaires à leur vérification.",
  robots: { index: false, follow: false },
  icons: {
    icon: [
      {
        url: "/assets/brand/coupket-mark.svg",
        type: "image/svg+xml",
        sizes: "any",
      },
    ],
    shortcut: "/assets/brand/coupket-mark.svg",
  },
};

/** Shared HTML shell applying fonts, global styles, and server-side document language. */
export function DocumentShell({
  lang = DEFAULT_LOCALE,
  children,
}: {
  lang?: Locale;
  children: React.ReactNode;
}) {
  return (
    <html
      lang={lang}
      className={`${barlow.variable} ${barlowSemiCondensed.variable} ${jetbrainsMono.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
