export const LOCALES = [
  { code: "fr", label: "Français", intlLocale: "fr-FR" },
  { code: "en", label: "English", intlLocale: "en-GB" },
  { code: "es", label: "Español", intlLocale: "es-ES" },
  { code: "de", label: "Deutsch", intlLocale: "de-DE" },
  { code: "pl", label: "Polski", intlLocale: "pl-PL" },
  { code: "pt", label: "Portuguese", intlLocale: "pt-PT" },
  { code: "nl", label: "Nederlands", intlLocale: "nl-NL" },
  { code: "it", label: "Italiano", intlLocale: "it-IT" },
  { code: "ro", label: "Română", intlLocale: "ro-RO" },
] as const;

export type Locale = (typeof LOCALES)[number]["code"];

export const DEFAULT_LOCALE: Locale = "fr";

export function hasLocale(value: string): value is Locale {
  return LOCALES.some((item) => item.code === value);
}

export function getIntlLocale(locale: Locale): string {
  return LOCALES.find((item) => item.code === locale)?.intlLocale ?? "fr-FR";
}
