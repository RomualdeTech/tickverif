const FALLBACK_SITE_URL = "http://localhost:3000";

function normalizeOrigin(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, "");
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

/** Resolves the public site origin used for Open Graph, Twitter Card, and canonical URLs. */
export function getSiteUrl(): URL {
  const candidate =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.SITE_URL ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL ||
    process.env.VERCEL_URL ||
    FALLBACK_SITE_URL;

  try {
    return new URL(normalizeOrigin(candidate));
  } catch {
    return new URL(FALLBACK_SITE_URL);
  }
}
