"use client";

import { useEffect, useRef, useState } from "react";

type PhoneCouponSlide = {
  id: string;
  brand: string;
  amount: string;
  pincode: string;
  domain: string;
  shell: string;
  shellHighlight: string;
  brandColor: string;
  pinFontSize: number;
};

const PHONE_SLIDES: PhoneCouponSlide[] = [
  {
    id: "neosurf",
    brand: "Neosurf",
    amount: "100",
    pincode: "1234 5678 9X",
    domain: "NEOSURF.COM",
    shell: "#e72683",
    shellHighlight: "#ff5cad",
    brandColor: "#e72683",
    pinFontSize: 19,
  },
  {
    id: "transcash",
    brand: "Transcash",
    amount: "100",
    pincode: "1234 5678 9012",
    domain: "TRANSCASH.FR",
    shell: "#dc1e2d",
    shellHighlight: "#ff5c69",
    brandColor: "#d8131b",
    pinFontSize: 16.5,
  },
  {
    id: "pcs",
    brand: "PCS",
    amount: "100",
    pincode: "PC12 3456 7X",
    domain: "MYPCS.COM",
    shell: "#e89a0c",
    shellHighlight: "#fcc23f",
    brandColor: "#b86b00",
    pinFontSize: 19,
  },
  {
    id: "paysafecard",
    brand: "PaysafeCard",
    amount: "100",
    pincode: "0123 4567 8901 2345",
    domain: "PAYSAFECARD.COM",
    shell: "#007cc3",
    shellHighlight: "#38b2f6",
    brandColor: "#0069a8",
    pinFontSize: 13.5,
  },
];

export function HeroBackground() {
  const videoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      if (media.matches) videoRef.current?.pause();
      else void videoRef.current?.play().catch(() => {});
    };
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return (
    <div className="hero-background" aria-hidden="true">
      <video
        ref={videoRef}
        muted
        loop
        playsInline
        preload="metadata"
      >
        <source src="/assets/videos/hero-background.mp4" type="video/mp4" />
      </video>
    </div>
  );
}

export function CouponCarousel({
  carouselLabel = "Aperçu automatique des coupons : {brand}",
  phoneLabel = "Téléphone affichant un coupon {brand} de {amount} euros",
}: {
  carouselLabel?: string;
  phoneLabel?: string;
}) {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActive((index) => (index + 1) % PHONE_SLIDES.length);
    }, 2000);
    return () => window.clearInterval(timer);
  }, []);

  const slide = PHONE_SLIDES[active];

  return (
    <div
      className="phone-showcase"
      aria-label={carouselLabel.replace("{brand}", slide.brand)}
    >
      <svg
        viewBox="0 0 420 468"
        className="phone-illustration"
        role="img"
        aria-label={phoneLabel
          .replace("{brand}", slide.brand)
          .replace("{amount}", slide.amount)}
      >
        <defs>
          <clipPath id="phone-screen-clip">
            <rect x="132" y="58" width="176" height="260" rx="4" />
          </clipPath>
          <filter id="hand-shadow" x="-15%" y="-10%" width="130%" height="130%">
            <feDropShadow
              dx="0"
              dy="14"
              stdDeviation="14"
              floodColor="#0f1234"
              floodOpacity="0.42"
            />
          </filter>
        </defs>

        <g filter="url(#hand-shadow)">
          {/* Poignet et paume derrière le téléphone (collés en bas sans contour horizontal) */}
          <path
            d="M142 474 L138 418 C115 395 94 360 94 316 L94 218 C94 188 122 178 144 192 L302 204 C318 192 324 152 332 140 C342 126 364 128 366 154 C368 188 358 232 350 264 C344 292 336 332 316 364 C302 386 286 402 284 420 L288 474 Z"
            fill="#f9c392"
          />
          {/* Ombre douce de la paume */}
          <path
            d="M148 474 L146 416 C168 424 226 424 252 402 C270 386 284 374 282 418 L284 474 Z"
            fill="#f0a875"
            opacity="0.55"
          />
          <path
            d="M142 474 L138 418 C115 395 94 360 94 316 L94 218 C94 188 122 178 144 192 L302 204 C318 192 324 152 332 140 C342 126 364 128 366 154 C368 188 358 232 350 264 C344 292 336 332 316 364 C302 386 286 402 284 420 L288 474"
            fill="none"
            stroke="#11131d"
            strokeWidth="5.5"
            strokeLinejoin="round"
          />

          {/* Ongle du pouce à droite */}
          <path
            d="M342 143 C349 138 358 140 360 150 C361 159 354 166 346 165 C340 164 337 151 342 143 Z"
            fill="#fde1c7"
            stroke="#11131d"
            strokeWidth="2.5"
          />
          <path
            d="M332 232 C336 250 334 270 326 284"
            fill="none"
            stroke="#11131d"
            strokeWidth="3"
            strokeLinecap="round"
          />

          {/* Corps du smartphone */}
          <g transform="rotate(-1.2 220 205)">
            <rect
              x="108"
              y="14"
              width="224"
              height="372"
              rx="28"
              fill={slide.shell}
              stroke="#11131d"
              strokeWidth="6.5"
              className="phone-shell-transition"
            />
            {/* Reflet interne du boîtier */}
            <rect
              x="116"
              y="22"
              width="208"
              height="356"
              rx="22"
              fill="none"
              stroke={slide.shellHighlight}
              strokeWidth="4"
              opacity="0.85"
              className="phone-shell-transition"
            />
            {/* Traits style BD sur le bas du boîtier */}
            <path
              d="M270 368 C295 366 310 356 314 334 M286 356 C298 354 304 348 306 338"
              fill="none"
              stroke="#11131d"
              strokeWidth="2.5"
              strokeLinecap="round"
              opacity="0.55"
            />

            {/* Haut-parleur & capteur frontal */}
            <circle cx="220" cy="28" r="2.8" fill="#11131d" />
            <circle cx="190" cy="39" r="3" fill="#11131d" />
            <rect
              x="202"
              y="36.5"
              width="38"
              height="5"
              rx="2.5"
              fill="none"
              stroke="#11131d"
              strokeWidth="2.5"
            />

            {/* Écran blanc */}
            <rect
              x="132"
              y="58"
              width="176"
              height="260"
              rx="3"
              fill="#ffffff"
              stroke="#11131d"
              strokeWidth="4.5"
            />

            {/* Contenu de l'écran (défilement toutes les 2s) */}
            <g clipPath="url(#phone-screen-clip)">
              {/* Hachures obliques style dessin derrière le PIN */}
              <path
                d="M214 148 L294 128 L194 176 L300 154 L182 204 L302 184 L172 234 L304 214 L168 264 L304 244 L176 294 L298 276 L204 312 L286 300"
                fill="none"
                stroke="#b7bdd8"
                strokeWidth="10"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.6"
              />

              <g key={slide.id} className="phone-screen-swap">
                {/* Cadenas de sécurité */}
                <path
                  d="M210 92 V82 C210 74 230 74 230 82 V92"
                  fill="none"
                  stroke="#11131d"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
                <rect
                  x="205"
                  y="90"
                  width="30"
                  height="24"
                  rx="4"
                  fill="#a6aed3"
                  stroke="#11131d"
                  strokeWidth="3.5"
                />
                <rect
                  x="213"
                  y="94"
                  width="14"
                  height="16"
                  rx="2"
                  fill="#ffffff"
                />
                <circle cx="220" cy="100" r="2.6" fill={slide.brandColor} />
                <path
                  d="M218.5 101 L221.5 101 L222.5 107 L217.5 107 Z"
                  fill={slide.brandColor}
                />

                {/* Nom de la marque */}
                <text
                  x="220"
                  y="142"
                  textAnchor="middle"
                  fill={slide.brandColor}
                  fontFamily="var(--font-display), sans-serif"
                  fontWeight="800"
                  fontSize="27"
                  letterSpacing="-0.5"
                >
                  {slide.brand}
                </text>

                {/* Valeur nominale */}
                <text
                  x="220"
                  y="182"
                  textAnchor="middle"
                  fill="#11131d"
                  fontFamily="var(--font-sans), sans-serif"
                  fontWeight="800"
                  fontSize="36"
                  letterSpacing="-1"
                >
                  {slide.amount}
                </text>

                {/* Sous-titre */}
                <text
                  x="220"
                  y="204"
                  textAnchor="middle"
                  fill="#11131d"
                  fontFamily="var(--font-display), sans-serif"
                  fontWeight="700"
                  fontSize="14.5"
                >
                  secure pincode
                </text>

                {/* Séparateur haut */}
                <line
                  x1="146"
                  y1="216"
                  x2="294"
                  y2="216"
                  stroke="#11131d"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />

                {/* Code PIN */}
                <text
                  x="220"
                  y="241"
                  textAnchor="middle"
                  fill="#11131d"
                  fontFamily="var(--font-display), sans-serif"
                  fontWeight="600"
                  fontSize={slide.pinFontSize}
                  letterSpacing="0.3"
                >
                  {slide.pincode}
                </text>

                {/* Séparateur bas */}
                <line
                  x1="146"
                  y1="252"
                  x2="294"
                  y2="252"
                  stroke="#11131d"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />

                {/* Domaine */}
                <text
                  x="220"
                  y="282"
                  textAnchor="middle"
                  fill="#11131d"
                  fontFamily="var(--font-display), sans-serif"
                  fontWeight="600"
                  fontSize="12.5"
                  letterSpacing="0.4"
                >
                  {slide.domain}
                </text>
              </g>
            </g>

            {/* Bouton Home circulaire (décoratif dans l'illustration) */}
            <circle
              cx="220"
              cy="351"
              r="18"
              fill={slide.shell}
              stroke="#11131d"
              strokeWidth="4.5"
              className="phone-shell-transition"
            />
            <circle
              cx="220"
              cy="351"
              r="13.5"
              fill="none"
              stroke={slide.shellHighlight}
              strokeWidth="2.5"
              opacity="0.7"
              className="phone-shell-transition"
            />
          </g>

          {/* Les 4 doigts repliés sur le côté gauche du téléphone */}
          {[
            { y: 162, w: 92, h: 37, rot: 7 },
            { y: 204, w: 95, h: 37, rot: 5 },
            { y: 246, w: 92, h: 37, rot: 4 },
            { y: 288, w: 87, h: 36, rot: 3 },
          ].map((finger, idx) => (
            <g
              key={idx}
              transform={`translate(56 ${finger.y}) rotate(${finger.rot})`}
            >
              <rect
                x="0"
                y="0"
                width={finger.w}
                height={finger.h}
                rx={finger.h / 2}
                fill="#f9c392"
                stroke="#11131d"
                strokeWidth="4.8"
              />
              {/* Ombre inférieure du doigt */}
              <path
                d={`M12 ${finger.h - 7} H${finger.w - 14}`}
                stroke="#efa56f"
                strokeWidth="4"
                strokeLinecap="round"
                opacity="0.8"
              />
              {/* Ongle */}
              <rect
                x={finger.w - 30}
                y="7"
                width="20"
                height={finger.h - 14}
                rx="6"
                fill="#fde1c7"
                stroke="#11131d"
                strokeWidth="2.5"
              />
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}
