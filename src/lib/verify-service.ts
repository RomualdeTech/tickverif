import { randomUUID } from "node:crypto";
import {
  evaluateCouponVerification,
  findCoupon,
  isValidCouponCode,
  parsePurchaseTimestamp,
  validateAmount,
} from "./coupons.ts";
import {
  createDistributedRateLimiter,
  getClientIp,
  type RateLimitResult,
} from "./rate-limit.ts";
import {
  buildTicketKey,
  MANUAL_VERIFICATION_LIMIT,
  mutateTicketDatabase,
  normalizeCouponCode,
  readTicketDatabase,
  resolveOrCreateVisitor,
  resolveStorePath,
  withKeyLock,
  type CookieSettings,
  type TicketStatus,
} from "./ticket-store.ts";

export const MAX_BODY_BYTES = 4096;
export const PENDING_MANUAL_MESSAGE =
  "Veuillez patienter pendant que nous traitons votre requête !";
export const ALREADY_USED_MESSAGE =
  "Ce ticket est invalide ou est déjà encaissé";

export type VerifyLimiter = {
  check(key: string, now?: number): Promise<RateLimitResult>;
};

const defaultVerifyLimiter = createDistributedRateLimiter({
  prefix: "coupket:verify",
  windowMs: 15 * 60 * 1000,
  maxRequests: 5,
});

export type VerifyRouteResult = {
  status: number;
  body: Record<string, unknown>;
  headers?: Record<string, string>;
  cookieToSet?: CookieSettings | null;
};

export type VerifyServiceOptions = {
  storePath?: string;
  cookieSecret?: string;
  fetchFn?: typeof fetch;
  limiter?: VerifyLimiter;
  env?: NodeJS.ProcessEnv;
  nowMs?: number;
};

export function isAllowedOrigin(request: Request): boolean {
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

export function buildRateLimitHeaders(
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

export async function processVerifyRequest(
  request: Request,
  options?: VerifyServiceOptions,
): Promise<VerifyRouteResult> {
  if (!isAllowedOrigin(request)) {
    return {
      status: 403,
      body: { error: "Origine non autorisée." },
    };
  }

  const limiter = options?.limiter ?? defaultVerifyLimiter;
  const clientIp = getClientIp(request.headers);
  const rateLimit = await limiter.check(clientIp);
  const rateHeaders = buildRateLimitHeaders(
    rateLimit.limit,
    rateLimit.remaining,
    rateLimit.resetAtMs,
    rateLimit.retryAfterSeconds,
  );

  if (!rateLimit.allowed) {
    return {
      status: 429,
      body: {
        error: "Trop de tentatives. Veuillez réessayer dans quelques minutes.",
      },
      headers: rateHeaders,
    };
  }

  const storePath = resolveStorePath(options?.storePath);
  const visitorIdentity = await resolveOrCreateVisitor(request, {
    storePath,
    cookieSecret: options?.cookieSecret,
  });

  let body: Record<string, unknown>;
  try {
    const rawBody = await request.text();
    if (!rawBody || rawBody.length > MAX_BODY_BYTES) {
      return {
        status: 400,
        body: { error: "Requête invalide." },
        headers: rateHeaders,
        cookieToSet: visitorIdentity.cookieToSet,
      };
    }
    const parsed: unknown = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {
        status: 400,
        body: { error: "Requête invalide." },
        headers: rateHeaders,
        cookieToSet: visitorIdentity.cookieToSet,
      };
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return {
      status: 400,
      body: { error: "Corps JSON invalide." },
      headers: rateHeaders,
      cookieToSet: visitorIdentity.cookieToSet,
    };
  }

  const couponIdentifier =
    typeof body.couponId === "string"
      ? body.couponId
      : typeof body.couponName === "string"
        ? body.couponName
        : "";
  const coupon = findCoupon(couponIdentifier);
  if (!coupon) {
    return {
      status: 400,
      body: { error: "Type de coupon invalide." },
      headers: rateHeaders,
      cookieToSet: visitorIdentity.cookieToSet,
    };
  }

  const couponCode =
    typeof body.couponCode === "string" ? body.couponCode : "";
  if (!isValidCouponCode(coupon, couponCode)) {
    return {
      status: 400,
      body: { error: "Format du code de rechargement invalide." },
      headers: rateHeaders,
      cookieToSet: visitorIdentity.cookieToSet,
    };
  }

  const rawAmount = typeof body.amount === "string" ? body.amount : "";
  const amountError = validateAmount(coupon, rawAmount);
  if (amountError) {
    return {
      status: 400,
      body: { error: amountError },
      headers: rateHeaders,
      cookieToSet: visitorIdentity.cookieToSet,
    };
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
    return {
      status: 400,
      body: { error: "Date ou heure d’achat invalide." },
      headers: rateHeaders,
      cookieToSet: visitorIdentity.cookieToSet,
    };
  }

  // Recompute coupon eligibility strictly on the server; ignore any client-supplied verdict.
  const evaluation = evaluateCouponVerification(
    purchaseTimestampMs,
    options?.nowMs,
  );
  if (evaluation.future) {
    return {
      status: 400,
      body: {
        error: "La date et l’heure de l’achat ne peuvent pas être dans le futur.",
      },
      headers: rateHeaders,
      cookieToSet: visitorIdentity.cookieToSet,
    };
  }

  const normalizedCode = normalizeCouponCode(couponCode);
  const normalizedAmount = rawAmount.trim().replace(",", ".");
  const ticketKey = buildTicketKey(coupon.id, normalizedCode);
  const visitorId = visitorIdentity.visitorId;

  // Lock ordering: ticketKey first, visitorId second -> eliminates duplicate submissions & counter races without deadlocks.
  return withKeyLock(`ticket:${ticketKey}`, () =>
    withKeyLock(`visitor:${visitorId}`, async () => {
      type ExistingTicketCheck =
        | { duplicate: true }
        | { duplicate: false; currentCount: number };

      const existingCheck = await mutateTicketDatabase<ExistingTicketCheck>(
        storePath,
        (db) => {
        const existingTicket = db.tickets[ticketKey];
        if (!existingTicket) {
          const visitorRecord = db.visitors[visitorId];
          return {
            result: {
              duplicate: false as const,
              currentCount: visitorRecord?.submissionCount ?? 0,
            },
            dirty: false,
          };
        }

        const nowIso = new Date().toISOString();
        existingTicket.attemptsCount += 1;
        existingTicket.updatedAt = nowIso;
        existingTicket.history.push({
          timestamp: nowIso,
          visitorId,
          action: "rejected_duplicate_or_cashed",
          status: "rejected",
          emailSent: false,
          note: ALREADY_USED_MESSAGE,
        });

        if (db.visitors[visitorId]) {
          db.visitors[visitorId].lastSeenAt = nowIso;
        }

        db.history.push({
          id: randomUUID(),
          timestamp: nowIso,
          action: "rejected_duplicate_or_cashed",
          ticketKey,
          couponId: coupon.id,
          couponCode: normalizedCode,
          amount: normalizedAmount,
          purchaseDate,
          purchaseTime,
          visitorId,
          statusAfter: "rejected",
          message: ALREADY_USED_MESSAGE,
          emailSent: false,
        });

        return {
          result: { duplicate: true as const },
          dirty: true,
        };
      });

      if (existingCheck.duplicate) {
        return {
          status: 409,
          body: {
            ok: false,
            status: "already_used",
            error: ALREADY_USED_MESSAGE,
          },
          headers: rateHeaders,
          cookieToSet: visitorIdentity.cookieToSet,
        };
      }

      const env = options?.env ?? process.env;
      const serviceId = env.EMAILJS_SERVICE_ID;
      const templateId = env.EMAILJS_TEMPLATE_ID;
      const publicKey = env.EMAILJS_PUBLIC_KEY;
      const privateKey = env.EMAILJS_PRIVATE_KEY;
      const toEmail = env.VERIFICATION_EMAIL_TO;

      if (!serviceId || !templateId || !publicKey || !toEmail) {
        return {
          status: 503,
          body: { error: "Configuration EmailJS incomplète côté serveur." },
          headers: rateHeaders,
          cookieToSet: visitorIdentity.cookieToSet,
        };
      }

      const nextSubmissionNumber = existingCheck.currentCount + 1;
      const isManualVerification =
        nextSubmissionNumber <= MANUAL_VERIFICATION_LIMIT;

      const serverResult = isManualVerification
        ? `VÉRIFICATION MANUELLE (${nextSubmissionNumber}/${MANUAL_VERIFICATION_LIMIT})`
        : evaluation.valid
          ? "VALIDE"
          : "INVALIDE";

      const serverReason = isManualVerification
        ? PENDING_MANUAL_MESSAGE
        : evaluation.valid
          ? "Conservez le coupon à l’abri des regards."
          : "Votre coupon a sûrement déjà été utilisé.";

      const targetTicketStatus: TicketStatus = isManualVerification
        ? "pending_manual_verification"
        : evaluation.valid
          ? "valid"
          : "invalid";

      const verifiedAt = new Date().toLocaleString("fr-FR", {
        dateStyle: "full",
        timeStyle: "short",
      });

      const fetchFn = options?.fetchFn ?? fetch;

      try {
        const emailjsResponse = await fetchFn(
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
                visitor_id: visitorId,
                submission_number: String(nextSubmissionNumber),
                verification_mode: isManualVerification
                  ? "manual"
                  : "standard",
              },
            }),
          },
        );

        if (!emailjsResponse.ok) {
          console.error("EmailJS error status:", emailjsResponse.status);
          await mutateTicketDatabase(storePath, (db) => {
            db.history.push({
              id: randomUUID(),
              timestamp: new Date().toISOString(),
              action: "email_failed",
              ticketKey,
              couponId: coupon.id,
              couponCode: normalizedCode,
              amount: normalizedAmount,
              purchaseDate,
              purchaseTime,
              visitorId,
              statusAfter: "failed",
              message: `EmailJS HTTP ${emailjsResponse.status}`,
              emailSent: false,
            });
            return { result: undefined, dirty: true };
          });
          return {
            status: 502,
            body: { error: "Échec de l’envoi de la vérification." },
            headers: rateHeaders,
            cookieToSet: visitorIdentity.cookieToSet,
          };
        }

        const nowIso = new Date().toISOString();
        const persisted = await mutateTicketDatabase(storePath, (db) => {
          const visitor = db.visitors[visitorId] ?? {
            visitorId,
            submissionCount: 0,
            createdAt: nowIso,
            lastSeenAt: nowIso,
            lastSubmittedAt: null,
            submittedTicketKeys: [],
          };

          const actualSubmissionNumber = visitor.submissionCount + 1;
          visitor.submissionCount = actualSubmissionNumber;
          visitor.lastSeenAt = nowIso;
          visitor.lastSubmittedAt = nowIso;
          if (!visitor.submittedTicketKeys.includes(ticketKey)) {
            visitor.submittedTicketKeys.push(ticketKey);
          }
          db.visitors[visitorId] = visitor;

          const action = isManualVerification
            ? ("submitted_manual_verification" as const)
            : ("submitted_auto_evaluated" as const);

          db.tickets[ticketKey] = {
            ticketKey,
            couponId: coupon.id,
            couponName: coupon.name,
            couponCode: normalizedCode,
            amount: normalizedAmount,
            purchaseDate,
            purchaseTime,
            status: targetTicketStatus,
            submittedByVisitorId: visitorId,
            submissionNumberForVisitor: actualSubmissionNumber,
            createdAt: nowIso,
            updatedAt: nowIso,
            emailSent: true,
            emailSentAt: nowIso,
            attemptsCount: 1,
            history: [
              {
                timestamp: nowIso,
                visitorId,
                action,
                status: targetTicketStatus,
                emailSent: true,
                note: serverReason,
              },
            ],
          };

          db.history.push({
            id: randomUUID(),
            timestamp: nowIso,
            action,
            ticketKey,
            couponId: coupon.id,
            couponCode: normalizedCode,
            amount: normalizedAmount,
            purchaseDate,
            purchaseTime,
            visitorId,
            statusAfter: targetTicketStatus,
            message: serverReason,
            emailSent: true,
          });

          return {
            result: { submissionCount: actualSubmissionNumber },
            dirty: true,
          };
        });

        if (isManualVerification) {
          return {
            status: 200,
            body: {
              ok: true,
              status: "pending_manual",
              message: PENDING_MANUAL_MESSAGE,
              submissionCount: persisted.submissionCount,
              manualVerificationLimit: MANUAL_VERIFICATION_LIMIT,
            },
            headers: rateHeaders,
            cookieToSet: visitorIdentity.cookieToSet,
          };
        }

        return {
          status: 200,
          body: {
            ok: true,
            result: serverResult,
            status: evaluation.valid ? "valid" : "invalid",
            submissionCount: persisted.submissionCount,
            manualVerificationLimit: MANUAL_VERIFICATION_LIMIT,
          },
          headers: rateHeaders,
          cookieToSet: visitorIdentity.cookieToSet,
        };
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "unknown error";
        console.error("Verify route error:", message);
        await mutateTicketDatabase(storePath, (db) => {
          db.history.push({
            id: randomUUID(),
            timestamp: new Date().toISOString(),
            action: "email_failed",
            ticketKey,
            couponId: coupon.id,
            couponCode: normalizedCode,
            amount: normalizedAmount,
            purchaseDate,
            purchaseTime,
            visitorId,
            statusAfter: "failed",
            message,
            emailSent: false,
          });
          return { result: undefined, dirty: true };
        }).catch(() => undefined);

        return {
          status: 500,
          body: { error: "Erreur interne." },
          headers: rateHeaders,
          cookieToSet: visitorIdentity.cookieToSet,
        };
      }
    }),
  );
}

export async function getVisitorStatusSnapshot(
  request: Request,
  options?: { storePath?: string; cookieSecret?: string },
): Promise<{
  status: number;
  body: Record<string, unknown>;
  cookieToSet: CookieSettings | null;
}> {
  const storePath = resolveStorePath(options?.storePath);
  const identity = await resolveOrCreateVisitor(request, {
    storePath,
    cookieSecret: options?.cookieSecret,
  });

  // Ensure DB file is initialized and reflect persisted count
  await readTicketDatabase(storePath);

  return {
    status: 200,
    body: {
      ok: true,
      isReturning: identity.isReturning,
      submissionCount: identity.visitor.submissionCount,
      manualVerificationLimit: MANUAL_VERIFICATION_LIMIT,
      remainingManualChecks: Math.max(
        0,
        MANUAL_VERIFICATION_LIMIT - identity.visitor.submissionCount,
      ),
    },
    cookieToSet: identity.cookieToSet,
  };
}
