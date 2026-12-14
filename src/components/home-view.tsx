import type { Dictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";
import { CouponCarousel, HeroBackground } from "./hero-media";
import { Icon } from "./icon";
import { Brand, FooterNavLinks, Navigation } from "./navigation";
import { FooterLanguageSwitcher } from "./footer-language-switcher";
import {
  FooterCouponLinks,
  VerificationWorkspace,
} from "./verification-workspace";

/** Localized home page view shared between `/` and `/coupket/[lang]`. */
export function HomeView({
  locale,
  dict,
}: {
  locale: Locale;
  dict: Dictionary;
}) {
  return (
    <>
      <Navigation locale={locale} labels={dict.nav} />
      <main id="accueil">
        <section className="hero">
          <HeroBackground />
          <div className="container hero-grid">
            <div className="hero-copy">
              <h1>
                {dict.hero.titleLine1}
                <br />
                {dict.hero.titleLine2}{" "}
                <strong className="gold-text">{dict.hero.titleHighlight}</strong>
              </h1>
              <p className="hero-description">
                {dict.hero.descBefore}
                <strong>{dict.hero.descBrands}</strong>
                {dict.hero.descAfter}
              </p>
              <div className="hero-actions">
                <a href="#verification" className="button hero-cta">
                  {dict.hero.primaryCta}
                </a>
                <a href="#fonctionnement" className="hero-secondary">
                  {dict.hero.secondaryCta}
                </a>
              </div>
            </div>
            <div className="hero-visual">
              <CouponCarousel
                carouselLabel={dict.hero.carouselLabel}
                phoneLabel={dict.hero.phoneLabel}
              />
            </div>
          </div>
        </section>
        <div className="supported-strip">
          <div className="container supported-inner">
            <div
              className="supported-brands"
              aria-label={dict.hero.supportedAriaLabel}
            >
              <span className="supported-logo" title="Transcash">
                <svg
                  viewBox="0 0 132 36"
                  height="28"
                  role="img"
                  aria-label="Transcash"
                >
                  <path
                    d="M12 13 C26 2, 56 2, 70 11"
                    fill="none"
                    stroke="#d8131b"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  />
                  <text
                    x="10"
                    y="24"
                    fill="#1d2236"
                    fontFamily="Arial, sans-serif"
                    fontWeight="800"
                    fontSize="16"
                    letterSpacing="-0.5"
                  >
                    trans
                    <tspan fill="#d8131b">cash</tspan>
                  </text>
                </svg>
              </span>

              <span className="supported-logo" title="PCS">
                <svg
                  viewBox="0 0 96 36"
                  height="28"
                  role="img"
                  aria-label="PCS"
                >
                  <g
                    fill="none"
                    stroke="#e51e25"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M12 28 V10 H24 C29 10, 29 19, 24 19 H12" />
                    <path d="M52 10 H39 C35 10, 35 28, 39 28 H52" />
                    <path d="M77 10 H63 C59 10, 59 19, 63 19 H74 C78 19, 78 28, 74 28 H59" />
                  </g>
                </svg>
              </span>

              <span className="supported-logo" title="Neosurf">
                <svg
                  viewBox="0 0 120 36"
                  height="28"
                  role="img"
                  aria-label="Neosurf"
                >
                  <text
                    x="60"
                    y="25"
                    textAnchor="middle"
                    fill="#ff0085"
                    fontFamily="Arial, sans-serif"
                    fontWeight="900"
                    fontSize="21"
                    letterSpacing="-0.6"
                  >
                    Neosurf
                  </text>
                </svg>
              </span>

              <span className="supported-logo" title="PaysafeCard">
                <svg
                  viewBox="0 0 156 36"
                  height="28"
                  role="img"
                  aria-label="PaysafeCard"
                >
                  <rect
                    x="6"
                    y="15"
                    width="14"
                    height="12"
                    rx="2.5"
                    fill="#e21b22"
                  />
                  <path
                    d="M9.5 15 V11.5 C9.5 9.2, 16.5 9.2, 16.5 11.5 V15"
                    fill="none"
                    stroke="#e21b22"
                    strokeWidth="2.4"
                  />
                  <circle cx="13" cy="21" r="1.4" fill="#ffffff" />
                  <text
                    x="26"
                    y="24"
                    fill="#0088cc"
                    fontFamily="Arial, sans-serif"
                    fontWeight="800"
                    fontSize="16.5"
                    letterSpacing="-0.4"
                  >
                    paysafe
                    <tspan fill="#ffffff">card</tspan>
                  </text>
                </svg>
              </span>
            </div>
          </div>
        </div>
        <VerificationWorkspace locale={locale} labels={dict.form}>
          <section
            id="fonctionnement"
            className="method-section section-anchor"
          >
            <div className="container">
              <div className="method-heading">
                <div>
                  <h2>
                    {dict.method.titleLine1}
                    <br />
                    <span className="muted-heading">
                      {dict.method.titleLine2}
                    </span>
                  </h2>
                </div>
                <p>{dict.method.subtitle}</p>
              </div>
              <div className="method-grid">
                {dict.method.steps.map((step) => (
                  <article className="method-card" key={step.number}>
                    <div className="method-card-top">
                      <span className="method-number">{step.number}</span>
                    </div>
                    <h3>{step.title}</h3>
                    <p>{step.description}</p>
                  </article>
                ))}
              </div>
            </div>
          </section>
        </VerificationWorkspace>
        <section
          id="informations"
          className="information-section section-anchor"
        >
          <div className="container information-inner">
            <div>
              <span className="eyebrow">{dict.faq.eyebrow}</span>
              <h2>{dict.faq.title}</h2>
              <p>{dict.faq.subtitle}</p>
            </div>
            <div className="faq-list">
              {dict.faq.items.map((item) => (
                <details key={item.question}>
                  <summary>
                    {item.question} <Icon name="chevron" />
                  </summary>
                  <p>{item.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>
      <footer className="site-footer">
        <div className="footer-main">
          <div className="footer-container footer-grid">
            <div className="footer-brand-col">
              <Brand variant="footer" ariaLabel={dict.nav.brandAriaLabel} />
            </div>
            <div className="footer-column">
              <h3>{dict.footer.navHeading}</h3>
              <FooterNavLinks
                homeLabel={dict.footer.navHome}
                navLabels={dict.nav}
              />
            </div>
            <div className="footer-column">
              <h3>{dict.footer.couponsHeading}</h3>
              <FooterCouponLinks />
            </div>
          </div>
        </div>
        <div className="footer-legal">
          <div className="footer-container">
            <p>{dict.footer.legal}</p>
          </div>
          <FooterLanguageSwitcher
            currentLocale={locale}
            ariaLabel={dict.footer.langAriaLabel}
          />
        </div>
      </footer>
    </>
  );
}
