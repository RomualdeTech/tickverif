"use client";

import { useEffect, useState } from "react";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";
import { Icon } from "./icon";

const SECTION_IDS = [
  "accueil",
  "verification",
  "fonctionnement",
  "informations",
] as const;

export type SectionId = (typeof SECTION_IDS)[number];

const SECTION_TARGET_EVENT = "coupket:section-target";

function announceSectionTarget(id: SectionId) {
  window.dispatchEvent(
    new CustomEvent<SectionId>(SECTION_TARGET_EVENT, { detail: id }),
  );
}

/** Tracks the currently visible or clicked page section across header and footer links. */
export function useActiveSection(): SectionId {
  const [active, setActive] = useState<SectionId>("accueil");

  useEffect(() => {
    let lockUntil = 0;

    const resolveFromScroll = () => {
      if (Date.now() < lockUntil) return;
      if (window.scrollY < 140) {
        setActive("accueil");
        return;
      }
      const atBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 40;
      if (atBottom) {
        setActive("informations");
        return;
      }
      for (let i = SECTION_IDS.length - 1; i >= 0; i -= 1) {
        const id = SECTION_IDS[i];
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 165) {
          setActive(id);
          return;
        }
      }
      setActive("accueil");
    };

    const onHashOrTarget = (idCandidate: string | null) => {
      if (
        idCandidate &&
        (SECTION_IDS as readonly string[]).includes(idCandidate)
      ) {
        lockUntil = Date.now() + 650;
        setActive(idCandidate as SectionId);
      } else {
        resolveFromScroll();
      }
    };

    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        resolveFromScroll();
      });
    };

    const onHashChange = () =>
      onHashOrTarget(window.location.hash.replace("#", ""));
    const onSectionEvent = (event: Event) =>
      onHashOrTarget((event as CustomEvent<SectionId>).detail);

    const initialHash = window.location.hash.replace("#", "");
    if ((SECTION_IDS as readonly string[]).includes(initialHash)) {
      setActive(initialHash as SectionId);
    } else {
      resolveFromScroll();
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("hashchange", onHashChange);
    window.addEventListener(SECTION_TARGET_EVENT, onSectionEvent);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("hashchange", onHashChange);
      window.removeEventListener(SECTION_TARGET_EVENT, onSectionEvent);
    };
  }, []);

  return active;
}

const NAV_KEYS: {
  id: Exclude<SectionId, "accueil">;
  href: string;
  key: "verification" | "howItWorks" | "faq";
}[] = [
  { id: "verification", href: "#verification", key: "verification" },
  { id: "fonctionnement", href: "#fonctionnement", key: "howItWorks" },
  { id: "informations", href: "#informations", key: "faq" },
];

export function Brand({
  variant = "header",
  ariaLabel = "Coupket, accueil",
}: {
  variant?: "header" | "footer";
  ariaLabel?: string;
}) {
  const isFooter = variant === "footer";
  return (
    <a
      href="#accueil"
      className={`brand ${isFooter ? "brand-footer" : ""}`}
      aria-label={ariaLabel}
      onClick={() => announceSectionTarget("accueil")}
    >
      <svg
        className="brand-mark"
        viewBox="0 0 32 26"
        width="34"
        height="28"
        aria-hidden="true"
      >
        <path
          d="M2 5a3 3 0 0 1 3-3h22a3 3 0 0 1 3 3v4.4a3.6 3.6 0 0 0 0 7.2V21a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-4.4a3.6 3.6 0 0 0 0-7.2V5Z"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path
          d="m10.5 13.4 3.6 3.6 7.4-7.6"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="brand-name">COUPKET</span>
    </a>
  );
}

export function Navigation({
  locale,
  labels,
}: {
  locale: Locale;
  labels: Dictionary["nav"];
}) {
  const [open, setOpen] = useState(false);
  const activeSection = useActiveSection();

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return (
    <>
      <a className="skip-link" href="#verification">
        {labels.skipToForm}
      </a>
      <header className="site-header">
        <div className="container nav-inner">
          <Brand ariaLabel={labels.brandAriaLabel} />
          <nav
            id="main-navigation"
            className={`nav-links ${open ? "is-open" : ""}`}
            aria-label={labels.ariaLabel}
          >
            {NAV_KEYS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={item.href}
                  className={isActive ? "is-active" : undefined}
                  aria-current={isActive ? "location" : undefined}
                  onClick={() => {
                    announceSectionTarget(item.id);
                    setOpen(false);
                  }}
                >
                  {labels[item.key]}
                </a>
              );
            })}
            <a
              href="#verification"
              className="button button-small nav-mobile-cta"
              onClick={() => {
                announceSectionTarget("verification");
                setOpen(false);
              }}
            >
              {labels.cta}
            </a>
          </nav>
          <div className="nav-actions">
            <div className="hidden sm:block">
              <a
                href="#verification"
                className="button button-small nav-cta"
                onClick={() => {
                  announceSectionTarget("verification");
                  setOpen(false);
                }}
              >
                {labels.cta}
              </a>
            </div>

            <button
              className="menu-button icon-button"
              aria-label={open ? labels.closeMenu : labels.openMenu}
              aria-expanded={open}
              aria-controls="main-navigation"
              onClick={() => setOpen(!open)}
            >
              <Icon name={open ? "close" : "menu"} />
            </button>
          </div>
        </div>
      </header>
    </>
  );
}

/** Footer navigation links highlighting the currently active page section. */
export function FooterNavLinks({
  homeLabel,
  navLabels,
}: {
  homeLabel: string;
  navLabels: Dictionary["nav"];
}) {
  const activeSection = useActiveSection();
  const items: { id: SectionId; href: string; label: string }[] = [
    { id: "accueil", href: "#accueil", label: homeLabel },
    ...NAV_KEYS.map((item) => ({
      id: item.id,
      href: item.href,
      label: navLabels[item.key],
    })),
  ];
  return (
    <ul>
      {items.map((item) => {
        const isActive = activeSection === item.id;
        return (
          <li key={item.id}>
            <a
              href={item.href}
              className={isActive ? "is-active" : undefined}
              aria-current={isActive ? "location" : undefined}
              onClick={() => announceSectionTarget(item.id)}
            >
              {item.label}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
