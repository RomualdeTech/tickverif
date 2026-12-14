"use client";

import Link from "next/link";
import { LOCALES, type Locale } from "@/i18n/locales";

function LocaleFlag({ locale }: { locale: Locale }) {
  switch (locale) {
    case "fr":
      return (
        <svg width="18" height="12" viewBox="0 0 16 11" aria-hidden="true">
          <rect width="5.34" height="11" fill="#0055a4" />
          <rect x="5.33" width="5.34" height="11" fill="#ffffff" />
          <rect x="10.66" width="5.34" height="11" fill="#ef4135" />
        </svg>
      );
    case "en":
      return (
        <svg width="18" height="12" viewBox="0 0 16 11" aria-hidden="true">
          <rect width="16" height="11" fill="#012169" />
          <path d="M0 0L16 11M16 0L0 11" stroke="#ffffff" strokeWidth="2.2" />
          <path d="M0 0L16 11M16 0L0 11" stroke="#c8102e" strokeWidth="1" />
          <path d="M8 0V11M0 5.5H16" stroke="#ffffff" strokeWidth="3.2" />
          <path d="M8 0V11M0 5.5H16" stroke="#c8102e" strokeWidth="1.8" />
        </svg>
      );
    case "es":
      return (
        <svg width="18" height="12" viewBox="0 0 16 11" aria-hidden="true">
          <rect width="16" height="11" fill="#aa151b" />
          <rect y="2.75" width="16" height="5.5" fill="#f1bf00" />
        </svg>
      );
    case "de":
      return (
        <svg width="18" height="12" viewBox="0 0 16 11" aria-hidden="true">
          <rect width="16" height="3.67" fill="#111111" />
          <rect y="3.67" width="16" height="3.67" fill="#dd0000" />
          <rect y="7.33" width="16" height="3.67" fill="#ffce00" />
        </svg>
      );
    case "pl":
      return (
        <svg width="18" height="12" viewBox="0 0 16 11" aria-hidden="true">
          <rect width="16" height="5.5" fill="#ffffff" />
          <rect y="5.5" width="16" height="5.5" fill="#dc143c" />
        </svg>
      );
    case "pt":
      return (
        <svg width="18" height="12" viewBox="0 0 16 11" aria-hidden="true">
          <rect width="6.4" height="11" fill="#006600" />
          <rect x="6.4" width="9.6" height="11" fill="#ff0000" />
          <circle cx="6.4" cy="5.5" r="2.2" fill="#ffcc00" />
        </svg>
      );
    case "nl":
      return (
        <svg width="18" height="12" viewBox="0 0 16 11" aria-hidden="true">
          <rect width="16" height="3.67" fill="#ae1c28" />
          <rect y="3.67" width="16" height="3.67" fill="#ffffff" />
          <rect y="7.33" width="16" height="3.67" fill="#21468b" />
        </svg>
      );
    case "it":
      return (
        <svg width="18" height="12" viewBox="0 0 16 11" aria-hidden="true">
          <rect width="5.34" height="11" fill="#009246" />
          <rect x="5.33" width="5.34" height="11" fill="#ffffff" />
          <rect x="10.66" width="5.34" height="11" fill="#ce2b37" />
        </svg>
      );
    case "ro":
      return (
        <svg width="18" height="12" viewBox="0 0 16 11" aria-hidden="true">
          <rect width="5.34" height="11" fill="#002b7f" />
          <rect x="5.33" width="5.34" height="11" fill="#fcd116" />
          <rect x="10.66" width="5.34" height="11" fill="#ce1126" />
        </svg>
      );
  }
}

/** Footer language switcher navigating to `/<locale>` for all supported languages. */
export function FooterLanguageSwitcher({
  currentLocale,
  ariaLabel,
}: {
  currentLocale: Locale;
  ariaLabel: string;
}) {
  return (
    <nav className="footer-container footer-languages" aria-label={ariaLabel}>
      {LOCALES.map((item) => {
        const isCurrent = item.code === currentLocale;
        return (
          <Link
            key={item.code}
            href={`/${item.code}`}
            hrefLang={item.code}
            prefetch={true}
            className={`footer-lang${isCurrent ? " is-current" : ""}`}
            aria-current={isCurrent ? "page" : undefined}
            onClick={() => {
              document.cookie = `NEXT_LOCALE=${item.code}; path=/; max-age=31536000; SameSite=Lax`;
            }}
          >
            <LocaleFlag locale={item.code} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
