"use client";

import Image from "next/image";
import { useState } from "react";
import { Icon } from "./icon";

export function Brand() {
  return (
    <a href="#accueil" className="brand" aria-label="TicketVerify, accueil">
      <Image
        src="/assets/brand/ticketverify-mark.png"
        alt=""
        width={48}
        height={48}
        loading="eager"
        unoptimized
      />
      <span>
        Ticket<span className="brand-accent">Verify</span>
        <small>LE COUPON, EN TOUTE CLARTÉ.</small>
      </span>
    </a>
  );
}

export function Navigation() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <a className="skip-link" href="#verification">
        Aller au formulaire
      </a>
      <header className="site-header">
        <div className="container nav-inner">
          <Brand />
          <nav
            id="main-navigation"
            className={`nav-links ${open ? "is-open" : ""}`}
            aria-label="Navigation principale"
          >
            <a href="#verification" onClick={() => setOpen(false)}>
              Vérification
            </a>
            <a href="#fonctionnement" onClick={() => setOpen(false)}>
              Comment ça marche
            </a>
            <a href="#informations" onClick={() => setOpen(false)}>
              FAQ
            </a>
          </nav>
          <div className="nav-actions">
            {/* On enveloppe le bouton dans une div pour garantir sa disparition sur mobile */}
            <div className="hidden sm:block">
              <a
                href="#verification"
                className="button button-small"
                onClick={() => setOpen(false)}
                style={{ whiteSpace: "nowrap" }} /* Empêche le texte de passer à la ligne */
              >
                Vérifier un coupon <Icon name="arrow" />
              </a>
            </div>
            
            <button
              className="menu-button icon-button"
              aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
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