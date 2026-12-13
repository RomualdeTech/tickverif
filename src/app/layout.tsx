import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TicketVerify — Vos coupons, en toute clarté",
  description:
    "TicketVerify, votre espace dédié aux coupons Transcash, PCS, Neosurf et PaysafeCard. Retrouvez les formats, les montants et les informations nécessaires à leur vérification.",
  robots: { index: false, follow: false },
  icons: { icon: "/assets/brand/ticketverify-mark.png" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
