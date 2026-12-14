"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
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

let currentActiveSection: SectionId = "accueil";
let lockUntil = 0;
let rafId = 0;
let initialSyncScheduled = false;
const subscribers = new Set<() => void>();

function setCurrentSection(next: SectionId) {
  if (currentActiveSection === next) return;
  currentActiveSection = next;
  for (const listener of subscribers) listener();
}

function computeActiveSection(): SectionId {
  if (window.scrollY < 140) return "accueil";
  const atBottom =
    window.innerHeight + window.scrollY >=
    document.documentElement.scrollHeight - 40;
  if (atBottom) return "informations";

  for (let i = SECTION_IDS.length - 1; i >= 0; i -= 1) {
    const id = SECTION_IDS[i];
    const el = document.getElementById(id);
    if (el && el.getBoundingClientRect().top <= 165) {
      return id;
    }
  }
  return "accueil";
}

function resolveFromScroll() {
  if (Date.now() < lockUntil) return;
  setCurrentSection(computeActiveSection());
}

function onHashOrTarget(idCandidate: string | null) {
  if (
    idCandidate &&
    (SECTION_IDS as readonly string[]).includes(idCandidate)
  ) {
    lockUntil = Date.now() + 650;
    setCurrentSection(idCandidate as SectionId);
  } else {
    resolveFromScroll();
  }
}

function handleScroll() {
  if (rafId) return;
  rafId = window.requestAnimationFrame(() => {
    rafId = 0;
    resolveFromScroll();
  });
}

function handleHashChange() {
  onHashOrTarget(window.location.hash.replace("#", ""));
}

function handleSectionEvent(event: Event) {
  onHashOrTarget((event as CustomEvent<SectionId>).detail);
}

function subscribeActiveSection(listener: () => void) {
  subscribers.add(listener);
  if (subscribers.size === 1) {
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("hashchange", handleHashChange);
    window.addEventListener(SECTION_TARGET_EVENT, handleSectionEvent);
    if (!initialSyncScheduled) {
      initialSyncScheduled = true;
      window.requestAnimationFrame(() => {
        initialSyncScheduled = false;
        const initialHash = window.location.hash.replace("#", "");
        if ((SECTION_IDS as readonly string[]).includes(initialHash)) {
          setCurrentSection(initialHash as SectionId);
        } else {
          resolveFromScroll();
        }
      });
    }
  }
  return () => {
    subscribers.delete(listener);
    if (subscribers.size === 0) {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("hashchange", handleHashChange);
      window.removeEventListener(SECTION_TARGET_EVENT, handleSectionEvent);
    }
  };
}

function getActiveSectionSnapshot(): SectionId {
  return currentActiveSection;
}

function getServerSectionSnapshot(): SectionId {
  return "accueil";
}

/** Tracks the currently visible or clicked page section across header and footer links. */
export function useActiveSection(): SectionId {
  return useSyncExternalStore(
    subscribeActiveSection,
    getActiveSectionSnapshot,
    getServerSectionSnapshot,
  );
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
