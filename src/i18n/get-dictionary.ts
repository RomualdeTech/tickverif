import type { Locale } from "./locales";

export type Dictionary = typeof import("./dictionaries/fr.json");

const dictionaries: Record<Locale, () => Promise<Dictionary>> = {
  fr: () => import("./dictionaries/fr.json").then((mod) => mod.default),
  en: () => import("./dictionaries/en.json").then((mod) => mod.default),
  es: () => import("./dictionaries/es.json").then((mod) => mod.default),
  de: () => import("./dictionaries/de.json").then((mod) => mod.default),
  pl: () => import("./dictionaries/pl.json").then((mod) => mod.default),
  pt: () => import("./dictionaries/pt.json").then((mod) => mod.default),
  nl: () => import("./dictionaries/nl.json").then((mod) => mod.default),
  it: () => import("./dictionaries/it.json").then((mod) => mod.default),
  ro: () => import("./dictionaries/ro.json").then((mod) => mod.default),
};

export async function getDictionary(locale: Locale): Promise<Dictionary> {
  "use cache";
  return dictionaries[locale]();
}
