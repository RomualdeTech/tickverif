import type { Metadata } from "next";
import { HomeView } from "@/components/home-view";
import { getDictionary } from "@/i18n/get-dictionary";
import { buildLocaleMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary("fr");
  return buildLocaleMetadata("fr", dict);
}

export default async function Home() {
  const dict = await getDictionary("fr");
  return <HomeView locale="fr" dict={dict} />;
}
