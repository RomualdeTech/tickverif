import { HomeView } from "@/components/home-view";
import { getDictionary } from "@/i18n/get-dictionary";

export default async function Home() {
  const dict = await getDictionary("fr");
  return <HomeView locale="fr" dict={dict} />;
}
