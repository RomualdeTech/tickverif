import { Suspense } from "react";
import { notFound } from "next/navigation";
import { DocumentShell, sharedMetadata } from "@/components/document-shell";
import { DEFAULT_LOCALE, hasLocale, LOCALES } from "@/i18n/locales";

export const metadata = sharedMetadata;

export function generateStaticParams() {
  return LOCALES.map((item) => ({ lang: item.code }));
}

async function LocalizedHtml({
  params,
  children,
}: {
  params: Promise<{ lang: string }>;
  children: React.ReactNode;
}) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return <DocumentShell lang={lang}>{children}</DocumentShell>;
}

export default function LocalizedRootLayout({
  children,
  params,
}: LayoutProps<"/[lang]">) {
  return (
    <Suspense fallback={<DocumentShell lang={DEFAULT_LOCALE}>{null}</DocumentShell>}>
      <LocalizedHtml params={params}>{children}</LocalizedHtml>
    </Suspense>
  );
}
