import { NextResponse } from "next/server";
import {
  evaluateCouponVerification,
  findCoupon,
  isValidCouponCode,
  parsePurchaseTimestamp,
  validateAmount,
} from "@/lib/coupons";
import { createDistributedRateLimiter, getClientIp } from "@/lib/rate-limit";

const MAX_BODY_BYTES = 4096;
const verifyLimiter = createDistributedRateLimiter({
  prefix: "coupket:verify",
  windowMs: 15 * 60 * 1000,
  maxRequests: 5,
});

function isAllowedOrigin(request: Request): boolean {
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return false;
  }

  const origin = request.headers.get("origin");
  if (!origin) return true;

  const expectedHost = (
    request.headers.get("x-forwarded-host") ??
    request.headers.get("host") ??
    ""
  )
    .split(",")[0]
    ?.trim()
    .toLowerCase();

  if (!expectedHost) return false;

  try {
    return new URL(origin).host.toLowerCase() === expectedHost;
  } catch {
    return false;
  }
}

function buildRateLimitHeaders(
  limit: number,
  remaining: number,
  resetAtMs: number,
  retryAfterSeconds?: number,
): Record<string, string> {
  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(limit),
    "X-RateLimit-Remaining": String(remaining),
    "X-RateLimit-Reset": String(Math.ceil(resetAtMs / 1000)),
  };
  if (retryAfterSeconds && retryAfterSeconds > 0) {
    headers["Retry-After"] = String(retryAfterSeconds);
  }
  return headers;
}

export async function POST(request: Request) {
  if (!isAllowedOrigin(request)) {
    return NextResponse.json(
      { error: "Origine non autorisée." },
      { status: 403 },
    );
  }

  const clientIp = getClientIp(request.headers);
  const rateLimit = await verifyLimiter.check(clientIp);
  const rateHeaders = buildRateLimitHeaders(
    rateLimit.limit,
    rateLimit.remaining,
    rateLimit.resetAtMs,
    rateLimit.retryAfterSeconds,
  );

  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error: "Trop de tentatives. Veuillez réessayer dans quelques minutes.",
      },
      { status: 429, headers: rateHeaders },
    );
  }

  let body: Record<string, unknown>;
  try {
    const rawBody = await request.text();
    if (!rawBody || rawBody.length > MAX_BODY_BYTES) {
      return NextResponse.json(
        { error: "Requête invalide." },
        { status: 400, headers: rateHeaders },
      );
    }
    const parsed: unknown = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json(
        { error: "Requête invalide." },
        { status: 400, headers: rateHeaders },
      );
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Corps JSON invalide." },
      { status: 400, headers: rateHeaders },
    );
  }

  const couponIdentifier =
    typeof body.couponId === "string"
      ? body.couponId
      : typeof body.couponName === "string"
        ? body.couponName
        : "";
  const coupon = findCoupon(couponIdentifier);
  if (!coupon) {
    return NextResponse.json(
      { error: "Type de coupon invalide." },
      { status: 400, headers: rateHeaders },
    );
  }

  const couponCode =
    typeof body.couponCode === "string" ? body.couponCode : "";
  if (!isValidCouponCode(coupon, couponCode)) {
    return NextResponse.json(
      { error: "Format du code de rechargement invalide." },
      { status: 400, headers: rateHeaders },
    );
  }

  const rawAmount = typeof body.amount === "string" ? body.amount : "";
  const amountError = validateAmount(coupon, rawAmount);
  if (amountError) {
    return NextResponse.json(
      { error: amountError },
      { status: 400, headers: rateHeaders },
    );
  }

  const purchaseDate =
    typeof body.purchaseDate === "string" ? body.purchaseDate.trim() : "";
  const purchaseTime =
    typeof body.purchaseTime === "string" ? body.purchaseTime.trim() : "";
  const rawTzOffset = body.timezoneOffsetMinutes;
  const timezoneOffsetMinutes =
    rawTzOffset === undefined ? 0 : Number(rawTzOffset);

  const purchaseTimestampMs = parsePurchaseTimestamp(
    purchaseDate,
    purchaseTime,
    timezoneOffsetMinutes,
  );
  if (purchaseTimestampMs === null) {
    return NextResponse.json(
      { error: "Date ou heure d’achat invalide." },
      { status: 400, headers: rateHeaders },
    );
  }

  // Recompute coupon eligibility strictly on the server; ignore any client-supplied verdict.
  const evaluation = evaluateCouponVerification(purchaseTimestampMs);
  if (evaluation.future) {
    return NextResponse.json(
      { error: "La date et l’heure de l’achat ne peuvent pas être dans le futur." },
      { status: 400, headers: rateHeaders },
    );
  }

  const serviceId = process.env.EMAILJS_SERVICE_ID;
  const templateId = process.env.EMAILJS_TEMPLATE_ID;
  const publicKey = process.env.EMAILJS_PUBLIC_KEY;
  const privateKey = process.env.EMAILJS_PRIVATE_KEY;
  const toEmail = process.env.VERIFICATION_EMAIL_TO;

  if (!serviceId || !templateId || !publicKey || !toEmail) {
    return NextResponse.json(
      { error: "Configuration EmailJS incomplète côté serveur." },
      { status: 503, headers: rateHeaders },
    );
  }

  const serverResult = evaluation.valid ? "VALIDE" : "INVALIDE";
  const serverReason = evaluation.valid
    ? "Conservez le coupon à l’abri des regards."
    : "Votre coupon a sûrement déjà été utilisé.";

  const normalizedCode = couponCode.trim().replace(/\s+/g, "").toUpperCase();
  const normalizedAmount = rawAmount.trim().replace(",", ".");
  const verifiedAt = new Date().toLocaleString("fr-FR", {
    dateStyle: "full",
    timeStyle: "short",
  });

  try {
    const emailjsResponse = await fetch(
      "https://api.emailjs.com/api/v1.0/email/send",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(10_000),
        body: JSON.stringify({
          service_id: serviceId,
          template_id: templateId,
          user_id: publicKey,
          ...(privateKey ? { accessToken: privateKey } : {}),
          template_params: {
            to_email: toEmail,
            coupon_name: coupon.name,
            coupon_code: normalizedCode,
            amount: normalizedAmount,
            purchase_date: purchaseDate,
            purchase_time: purchaseTime,
            verified_at: verifiedAt,
            result: serverResult,
            reason: serverReason,
          },
        }),
      },
    );

    if (!emailjsResponse.ok) {
      console.error("EmailJS error status:", emailjsResponse.status);
      return NextResponse.json(
        { error: "Échec de l’envoi de la vérification." },
        { status: 502, headers: rateHeaders },
      );
    }

    return NextResponse.json(
      { ok: true, result: serverResult },
      { headers: rateHeaders },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    console.error("Verify route error:", message);
    return NextResponse.json(
      { error: "Erreur interne." },
      { status: 500, headers: rateHeaders },
    );
  }
}
