import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HomeView } from "@/components/home-view";
import { getDictionary } from "@/i18n/get-dictionary";
import { hasLocale, LOCALES } from "@/i18n/locales";
import { buildLocaleMetadata } from "@/lib/seo";

export function generateStaticParams() {
  return LOCALES.map((item) => ({ lang: item.code }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return buildLocaleMetadata(lang, dict);
}

async function LocalizedHomeContent({
  params,
}: Pick<PageProps<"/[lang]">, "params">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  return <HomeView locale={lang} dict={dict} />;
}

export default function LocalizedHomePage({ params }: PageProps<"/[lang]">) {
  return (
    <Suspense fallback={<div className="hero-shell-fallback" aria-hidden="true" />}>
      <LocalizedHomeContent params={params} />
    </Suspense>
  );
}
