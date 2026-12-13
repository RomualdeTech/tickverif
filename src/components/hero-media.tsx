"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { COUPONS } from "@/lib/coupons";
import { Icon } from "./icon";

export function HeroBackground() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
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
    <>
      <div className="hero-background" aria-hidden="true">
        <video
          ref={videoRef}
          muted
          loop
          playsInline
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
        >
          <source src="/assets/videos/hero-background.mp4" type="video/mp4" />
        </video>
      </div>
      <button
        className="video-control"
        onClick={() => {
          if (playing) videoRef.current?.pause();
          else void videoRef.current?.play().catch(() => {});
        }}
        aria-label={
          playing ? "Mettre la vidéo de fond en pause" : "Lire la vidéo de fond"
        }
      >
        <Icon name={playing ? "pause" : "play"} />
        <span>Animation de fond</span>
      </button>
    </>
  );
}

export function CouponCarousel({
  availableImages,
}: {
  availableImages: string[];
}) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const interacting = hovered || focused;
  const [reducedMotion, setReducedMotion] = useState(false);
  const [failedImages, setFailedImages] = useState<string[]>([]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (paused || interacting || reducedMotion) return;
    const timer = window.setInterval(
      () => setActive((index) => (index + 1) % COUPONS.length),
      5000,
    );
    return () => window.clearInterval(timer);
  }, [paused, interacting, reducedMotion]);

  const coupon = COUPONS[active];
  return (
    <section
      className="coupon-showcase"
      aria-roledescription="carrousel"
      aria-label="Les quatre coupons"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          setFocused(false);
      }}
    >
      <div
        className="carousel-stage"
        aria-live={paused || interacting || reducedMotion ? "polite" : "off"}
      >
        {COUPONS.map((item, index) => (
          <div
            key={item.id}
            className={`carousel-slide ${index === active ? "is-active" : ""}`}
            aria-hidden={index !== active}
            role="group"
            aria-roledescription="diapositive"
            aria-label={`${index + 1} sur 4 : ${item.name}`}
          >
            <div className="coupon-artwork">
              {availableImages.includes(item.image) &&
              !failedImages.includes(item.image) ? (
                <Image
                  src={item.image}
                  alt={`Visuel du coupon ${item.name}`}
                  fill
                  sizes="(max-width: 900px) 90vw, 42vw"
                  className="coupon-image"
                  onError={() =>
                    setFailedImages((previous) => [...previous, item.image])
                  }
                  unoptimized
                />
              ) : (
                <div className={`specimen-ticket ticket-${item.color}`}>
                  <div className="ticket-top">
                    <span className="ticket-monogram">{item.short}</span>
                    <span>
                      COUPON NUMÉRIQUE<small>COLLECTION TICKETVERIFY</small>
                    </span>
                    <Icon name="ticket" />
                  </div>
                  <div className="ticket-main">
                    <span className="ticket-overline">
                      À CHAQUE COUPON, SON FORMAT.
                    </span>
                    <strong>{item.name}</strong>
                    <span className="ticket-caption">
                      Un parcours pensé pour vous.
                    </span>
                  </div>
                  <div className="ticket-bottom">
                    <div>
                      <span className="barcode" aria-hidden="true" />
                      <span className="ticket-serial">
                        TV · {String(index + 1).padStart(4, "0")}
                      </span>
                    </div>
                    <span className="ticket-value">
                      {item.short}
                      <small>COUPON DE RECHARGE</small>
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
      <div className="showcase-footer">
        <div>
          <span className="status-dot gold" />
          <strong>{coupon.name}</strong>
          <span className="showcase-format">
            {coupon.length} {coupon.numeric ? "chiffres" : "caractères"}
          </span>
        </div>
        <span className="slide-count">
          0{active + 1}
          <span> / 04</span>
        </span>
      </div>
      <div className="carousel-controls">
        <div className="carousel-dots">
          {COUPONS.map((item, index) => (
            <button
              key={item.id}
              aria-label={`Afficher ${item.name}`}
              aria-current={index === active ? "true" : undefined}
              className={index === active ? "active" : ""}
              onClick={() => setActive(index)}
            />
          ))}
        </div>
        <button
          className="carousel-pause"
          disabled={reducedMotion}
          onClick={() => setPaused(!paused)}
          aria-label={
            paused || reducedMotion
              ? "Activer le défilement automatique"
              : "Mettre le carrousel en pause"
          }
        >
          <Icon name={paused || reducedMotion ? "play" : "pause"} />
        </button>
      </div>
    </section>
  );
}
