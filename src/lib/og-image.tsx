import { ImageResponse } from "next/og";
import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";

export const OG_IMAGE_SIZE = {
  width: 1200,
  height: 630,
} as const;

export const OG_IMAGE_CONTENT_TYPE = "image/png";

const SUPPORTED_BRANDS = ["Transcash", "PCS", "Neosurf", "PaysafeCard"];

/** Renders a 1200x630 PNG social share card displaying the Coupket logo, name, and description. */
export async function renderBrandOgImage(locale: Locale) {
  const dict = await getDictionary(locale);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 68px",
          background:
            "linear-gradient(135deg, #1d2236 0%, #3a1953 48%, #d42580 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top brand row: logo + COUPKET */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center" }}>
            <div
              style={{
                width: 68,
                height: 68,
                borderRadius: 18,
                backgroundColor: "#ff0085",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                marginRight: 20,
                boxShadow: "0 12px 28px rgba(0, 0, 0, 0.28)",
              }}
            >
              <svg
                width="42"
                height="34"
                viewBox="0 0 32 26"
                fill="none"
              >
                <path
                  d="M2 5a3 3 0 0 1 3-3h22a3 3 0 0 1 3 3v4.4a3.6 3.6 0 0 0 0 7.2V21a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-4.4a3.6 3.6 0 0 0 0-7.2V5Z"
                  stroke="#ffffff"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
                <path
                  d="m10.5 13.4 3.6 3.6 7.4-7.6"
                  stroke="#ffffff"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div
              style={{
                display: "flex",
                fontSize: 40,
                fontWeight: 800,
                letterSpacing: "0.08em",
              }}
            >
              COUPKET
            </div>
          </div>

          <div
            style={{
              display: "flex",
              padding: "10px 20px",
              borderRadius: 999,
              backgroundColor: "rgba(255, 255, 255, 0.14)",
              border: "1px solid rgba(255, 255, 255, 0.28)",
              fontSize: 20,
              fontWeight: 600,
              letterSpacing: "0.04em",
            }}
          >
            {locale.toUpperCase()}
          </div>
        </div>

        {/* Center headline + localized description */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            maxWidth: 980,
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              fontSize: 60,
              fontWeight: 800,
              lineHeight: 1.12,
              letterSpacing: "-0.02em",
              marginBottom: 22,
            }}
          >
            <span style={{ marginRight: 14 }}>{dict.hero.titleLine1}</span>
            <span style={{ marginRight: 14 }}>{dict.hero.titleLine2}</span>
            <span style={{ color: "#ffd1ec" }}>{dict.hero.titleHighlight}</span>
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 26,
              lineHeight: 1.42,
              color: "rgba(255, 255, 255, 0.88)",
            }}
          >
            {dict.meta.description}
          </div>
        </div>

        {/* Bottom supported coupon pills */}
        <div style={{ display: "flex", alignItems: "center" }}>
          {SUPPORTED_BRANDS.map((brand) => (
            <div
              key={brand}
              style={{
                display: "flex",
                padding: "10px 22px",
                marginRight: 14,
                borderRadius: 10,
                backgroundColor: "rgba(17, 19, 29, 0.48)",
                border: "1px solid rgba(255, 255, 255, 0.2)",
                fontSize: 21,
                fontWeight: 700,
                color: "#ffffff",
              }}
            >
              {brand}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...OG_IMAGE_SIZE },
  );
}

/** Renders a square PNG app icon featuring the pink Coupket ticket mark. */
export function renderBrandSquareIcon(size: number) {
  const iconWidth = Math.round(size * 0.62);
  const iconHeight = Math.round(iconWidth * (26 / 32));
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: Math.round(size * 0.22),
          background: "linear-gradient(135deg, #ff0085 0%, #d42580 100%)",
        }}
      >
        <svg
          width={iconWidth}
          height={iconHeight}
          viewBox="0 0 32 26"
          fill="none"
        >
          <path
            d="M2 5a3 3 0 0 1 3-3h22a3 3 0 0 1 3 3v4.4a3.6 3.6 0 0 0 0 7.2V21a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-4.4a3.6 3.6 0 0 0 0-7.2V5Z"
            stroke="#ffffff"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="m10.5 13.4 3.6 3.6 7.4-7.6"
            stroke="#ffffff"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    ),
    { width: size, height: size },
  );
}
