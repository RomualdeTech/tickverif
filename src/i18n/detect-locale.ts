import { DEFAULT_LOCALE, hasLocale, type Locale } from "./locales";

const COUNTRY_TO_LOCALE: Record<string, Locale> = {
  // French-speaking
  FR: "fr",
  MC: "fr",
  LU: "fr",
  SN: "fr",
  CI: "fr",
  CM: "fr",
  CD: "fr",
  CG: "fr",
  GA: "fr",
  MG: "fr",
  ML: "fr",
  NE: "fr",
  BF: "fr",
  TG: "fr",
  BJ: "fr",
  GN: "fr",
  HT: "fr",
  DZ: "fr",
  MA: "fr",
  TN: "fr",
  // English-speaking
  GB: "en",
  US: "en",
  AU: "en",
  NZ: "en",
  IE: "en",
  SG: "en",
  ZA: "en",
  NG: "en",
  KE: "en",
  GH: "en",
  // Spanish-speaking
  ES: "es",
  MX: "es",
  AR: "es",
  CO: "es",
  CL: "es",
  PE: "es",
  VE: "es",
  EC: "es",
  GT: "es",
  CU: "es",
  BO: "es",
  DO: "es",
  HN: "es",
  PY: "es",
  SV: "es",
  NI: "es",
  CR: "es",
  PA: "es",
  UY: "es",
  // German-speaking
  DE: "de",
  AT: "de",
  LI: "de",
  // Polish
  PL: "pl",
  // Portuguese-speaking
  PT: "pt",
  BR: "pt",
  AO: "pt",
  MZ: "pt",
  CV: "pt",
  // Dutch-speaking
  NL: "nl",
  SR: "nl",
  // Italian-speaking
  IT: "it",
  SM: "it",
  VA: "it",
  // Romanian-speaking
  RO: "ro",
  MD: "ro",
};

const MULTILINGUAL_COUNTRIES: Record<string, readonly Locale[]> = {
  BE: ["nl", "fr", "de"],
  CH: ["de", "fr", "it"],
  CA: ["en", "fr"],
};

/** Parses the Accept-Language header in priority order and returns the first matching locale. */
export function matchAcceptLanguage(
  header: string | null,
  allowed?: readonly Locale[],
): Locale | null {
  if (!header) return null;

  const candidates = header
    .split(",")
    .map((part) => {
      const [rawTag, ...params] = part.trim().split(";");
      const qParam = params.find((p) => p.trim().startsWith("q="));
      const q = qParam ? Number.parseFloat(qParam.trim().slice(2)) : 1;
      return {
        tag: rawTag.trim().toLowerCase(),
        q: Number.isFinite(q) ? q : 0,
      };
    })
    .filter((entry) => entry.tag && entry.tag !== "*" && entry.q > 0)
    .sort((a, b) => b.q - a.q);

  for (const { tag } of candidates) {
    const base = tag.split("-")[0];
    if (hasLocale(base) && (!allowed || allowed.includes(base))) {
      return base;
    }
  }

  return null;
}

/** Detects visitor locale from preference cookie, geolocation country header, or Accept-Language. */
export function detectRequestLocale(
  headers: Headers,
  cookieLocale?: string | null,
): Locale {
  if (cookieLocale && hasLocale(cookieLocale)) {
    return cookieLocale;
  }

  const countryCode = (
    headers.get("x-vercel-ip-country") ??
    headers.get("cf-ipcountry") ??
    headers.get("x-appengine-country") ??
    headers.get("x-country-code")
  )
    ?.trim()
    .toUpperCase();

  const acceptLang = headers.get("accept-language");

  if (countryCode && countryCode in MULTILINGUAL_COUNTRIES) {
    const nationalLocales = MULTILINGUAL_COUNTRIES[countryCode];
    return matchAcceptLanguage(acceptLang, nationalLocales) ?? nationalLocales[0];
  }

  if (countryCode && countryCode in COUNTRY_TO_LOCALE) {
    return COUNTRY_TO_LOCALE[countryCode];
  }

  return matchAcceptLanguage(acceptLang) ?? DEFAULT_LOCALE;
}
