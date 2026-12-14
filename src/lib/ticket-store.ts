import { createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import type { CouponId } from "./coupons.ts";

export const VISITOR_COOKIE_NAME = "coupket_vid";
export const VISITOR_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;
export const MANUAL_VERIFICATION_LIMIT = 3;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type TicketStatus =
  | "pending_manual_verification"
  | "valid"
  | "invalid"
  | "cashed";

export type TicketHistoryEvent = {
  timestamp: string;
  visitorId: string;
  action:
    | "submitted_manual_verification"
    | "submitted_auto_evaluated"
    | "rejected_duplicate_or_cashed";
  status: TicketStatus | "rejected";
  emailSent: boolean;
  note?: string;
};

export type TicketRecord = {
  ticketKey: string;
  couponId: CouponId;
  couponName: string;
  couponCode: string;
  amount: string;
  purchaseDate: string;
  purchaseTime: string;
  status: TicketStatus;
  submittedByVisitorId: string;
  submissionNumberForVisitor: number;
  createdAt: string;
  updatedAt: string;
  emailSent: boolean;
  emailSentAt: string | null;
  attemptsCount: number;
  history: TicketHistoryEvent[];
};

export type GlobalHistoryEntry = {
  id: string;
  timestamp: string;
  action:
    | "submitted_manual_verification"
    | "submitted_auto_evaluated"
    | "rejected_duplicate_or_cashed"
    | "email_failed";
  ticketKey: string;
  couponId: CouponId;
  couponCode: string;
  amount: string;
  purchaseDate: string;
  purchaseTime: string;
  visitorId: string;
  statusAfter: TicketStatus | "rejected" | "failed";
  message: string;
  emailSent: boolean;
};

export type VisitorRecord = {
  visitorId: string;
  submissionCount: number;
  createdAt: string;
  lastSeenAt: string;
  lastSubmittedAt: string | null;
  submittedTicketKeys: string[];
};

export type TicketDatabase = {
  version: number;
  visitors: Record<string, VisitorRecord>;
  tickets: Record<string, TicketRecord>;
  history: GlobalHistoryEntry[];
};

export type CookieSettings = {
  name: string;
  value: string;
  httpOnly: true;
  sameSite: "lax";
  path: "/";
  maxAge: number;
  secure: boolean;
};

type LockRegistry = {
  storeQueue: Promise<unknown>;
  keyQueues: Map<string, Promise<unknown>>;
  secretCache: Map<string, string>;
};

const GLOBAL_REGISTRY_KEY = Symbol.for("coupket.ticketStoreRegistry");

function getLockRegistry(): LockRegistry {
  const g = globalThis as Record<symbol, LockRegistry | undefined>;
  if (!g[GLOBAL_REGISTRY_KEY]) {
    g[GLOBAL_REGISTRY_KEY] = {
      storeQueue: Promise.resolve(),
      keyQueues: new Map(),
      secretCache: new Map(),
    };
  }
  return g[GLOBAL_REGISTRY_KEY]!;
}

/** Runs an async task sequentially under a named key lock to avoid race conditions. */
export async function withKeyLock<T>(
  lockKey: string,
  task: () => Promise<T>,
): Promise<T> {
  const registry = getLockRegistry();
  const previous = registry.keyQueues.get(lockKey) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = previous.then(() => current);
  registry.keyQueues.set(lockKey, chained);

  await previous;
  try {
    return await task();
  } finally {
    release();
    if (registry.keyQueues.get(lockKey) === chained) {
      registry.keyQueues.delete(lockKey);
    }
  }
}

/** Runs a store read/write operation under a single serialized store queue. */
async function withStoreLock<T>(task: () => Promise<T>): Promise<T> {
  const registry = getLockRegistry();
  const run = registry.storeQueue.then(task, task);
  registry.storeQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export function resolveStorePath(overridePath?: string): string {
  const configured = overridePath?.trim() || process.env.TICKET_STORE_PATH?.trim();
  if (configured) return path.resolve(configured);
  return path.join(process.cwd(), "data", "tickets.json");
}

export function buildTicketKey(couponId: CouponId, rawCode: string): string {
  const normalizedCode = rawCode.trim().replace(/\s+/g, "").toUpperCase();
  return `${couponId}:${normalizedCode}`;
}

export function normalizeCouponCode(rawCode: string): string {
  return rawCode.trim().replace(/\s+/g, "").toUpperCase();
}

function createEmptyDatabase(): TicketDatabase {
  return {
    version: 1,
    visitors: {},
    tickets: {},
    history: [],
  };
}

function normalizeDatabase(raw: unknown): TicketDatabase {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return createEmptyDatabase();
  }
  const obj = raw as Record<string, unknown>;
  const visitors: Record<string, VisitorRecord> = {};
  const tickets: Record<string, TicketRecord> = {};

  if (obj.visitors && typeof obj.visitors === "object" && !Array.isArray(obj.visitors)) {
    for (const [id, value] of Object.entries(obj.visitors as Record<string, unknown>)) {
      if (!value || typeof value !== "object" || Array.isArray(value)) continue;
      const v = value as Record<string, unknown>;
      const count = Number(v.submissionCount);
      visitors[id] = {
        visitorId: typeof v.visitorId === "string" ? v.visitorId : id,
        submissionCount: Number.isFinite(count) && count >= 0 ? Math.floor(count) : 0,
        createdAt: typeof v.createdAt === "string" ? v.createdAt : new Date().toISOString(),
        lastSeenAt: typeof v.lastSeenAt === "string" ? v.lastSeenAt : new Date().toISOString(),
        lastSubmittedAt: typeof v.lastSubmittedAt === "string" ? v.lastSubmittedAt : null,
        submittedTicketKeys: Array.isArray(v.submittedTicketKeys)
          ? v.submittedTicketKeys.filter((item): item is string => typeof item === "string")
          : [],
      };
    }
  }

  if (obj.tickets && typeof obj.tickets === "object" && !Array.isArray(obj.tickets)) {
    for (const [rawKey, value] of Object.entries(obj.tickets as Record<string, unknown>)) {
      if (!value || typeof value !== "object" || Array.isArray(value)) continue;
      const t = value as Record<string, unknown>;
      const couponId = (typeof t.couponId === "string" ? t.couponId : rawKey.split(":")[0]) as CouponId;
      const rawCode = typeof t.couponCode === "string" ? t.couponCode : rawKey.split(":")[1] ?? "";
      const canonicalKey =
        couponId && rawCode ? buildTicketKey(couponId, rawCode) : rawKey;
      const attempts = Number(t.attemptsCount);
      tickets[canonicalKey] = {
        ...(t as Partial<TicketRecord>),
        ticketKey: canonicalKey,
        couponId,
        couponName: typeof t.couponName === "string" ? t.couponName : String(couponId),
        couponCode: normalizeCouponCode(rawCode),
        amount: typeof t.amount === "string" ? t.amount : String(t.amount ?? ""),
        purchaseDate: typeof t.purchaseDate === "string" ? t.purchaseDate : "",
        purchaseTime: typeof t.purchaseTime === "string" ? t.purchaseTime : "",
        status: (typeof t.status === "string" ? t.status : "cashed") as TicketStatus,
        submittedByVisitorId:
          typeof t.submittedByVisitorId === "string" ? t.submittedByVisitorId : "system",
        submissionNumberForVisitor: Number.isFinite(Number(t.submissionNumberForVisitor))
          ? Number(t.submissionNumberForVisitor)
          : 1,
        createdAt: typeof t.createdAt === "string" ? t.createdAt : new Date().toISOString(),
        updatedAt: typeof t.updatedAt === "string" ? t.updatedAt : new Date().toISOString(),
        emailSent: typeof t.emailSent === "boolean" ? t.emailSent : true,
        emailSentAt: typeof t.emailSentAt === "string" ? t.emailSentAt : null,
        attemptsCount: Number.isFinite(attempts) && attempts >= 1 ? Math.floor(attempts) : 1,
        history: Array.isArray(t.history) ? (t.history as TicketHistoryEvent[]) : [],
      };
    }
  }

  const history = Array.isArray(obj.history)
    ? (obj.history as GlobalHistoryEntry[])
    : [];

  return {
    version: typeof obj.version === "number" ? obj.version : 1,
    visitors,
    tickets,
    history,
  };
}

async function writeFileAtomic(filePath: string, content: string): Promise<void> {
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${randomUUID()}.tmp`;
  await fs.writeFile(tmpPath, content, "utf8");
  try {
    await fs.rename(tmpPath, filePath);
  } catch (error) {
    // Retry once on transient Windows rename lock, then clean up tmp on failure
    const code = (error as NodeJS.ErrnoException)?.code;
    if (code === "EPERM" || code === "EBUSY" || code === "EACCES") {
      await new Promise((resolve) => setTimeout(resolve, 25));
      try {
        await fs.rename(tmpPath, filePath);
        return;
      } catch (retryError) {
        await fs.unlink(tmpPath).catch(() => undefined);
        throw retryError;
      }
    }
    await fs.unlink(tmpPath).catch(() => undefined);
    throw error;
  }
}

async function readDatabaseUnlocked(storePath: string): Promise<TicketDatabase> {
  try {
    const raw = await fs.readFile(storePath, "utf8");
    if (!raw.trim()) {
      const empty = createEmptyDatabase();
      await writeFileAtomic(storePath, JSON.stringify(empty, null, 2) + "\n");
      return empty;
    }
    return normalizeDatabase(JSON.parse(raw));
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code === "ENOENT") {
      const empty = createEmptyDatabase();
      await writeFileAtomic(storePath, JSON.stringify(empty, null, 2) + "\n");
      return empty;
    }
    throw error;
  }
}

/** Executes a transactional read-modify-write against the JSON ticket store. */
export async function mutateTicketDatabase<T>(
  storePath: string,
  mutator: (db: TicketDatabase) => Promise<{ result: T; dirty: boolean }> | { result: T; dirty: boolean },
): Promise<T> {
  return withStoreLock(async () => {
    const db = await readDatabaseUnlocked(storePath);
    const { result, dirty } = await mutator(db);
    if (dirty) {
      await writeFileAtomic(storePath, JSON.stringify(db, null, 2) + "\n");
    }
    return result;
  });
}

export async function readTicketDatabase(storePath: string): Promise<TicketDatabase> {
  return withStoreLock(() => readDatabaseUnlocked(storePath));
}

async function getSigningSecret(storePath: string, explicitSecret?: string): Promise<string> {
  const envSecret = explicitSecret?.trim() || process.env.VISITOR_COOKIE_SECRET?.trim();
  if (envSecret) return envSecret;

  const secretPath = path.join(path.dirname(storePath), ".visitor-secret");
  const registry = getLockRegistry();
  const cached = registry.secretCache.get(secretPath);
  if (cached) return cached;

  await fs.mkdir(path.dirname(secretPath), { recursive: true });
  try {
    const existing = (await fs.readFile(secretPath, "utf8")).trim();
    if (existing) {
      registry.secretCache.set(secretPath, existing);
      return existing;
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code !== "ENOENT") throw error;
  }

  const generated = randomBytes(32).toString("hex");
  try {
    await fs.writeFile(secretPath, generated + "\n", { encoding: "utf8", flag: "wx", mode: 0o600 });
    registry.secretCache.set(secretPath, generated);
    return generated;
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code === "EEXIST") {
      const existing = (await fs.readFile(secretPath, "utf8")).trim();
      if (existing) {
        registry.secretCache.set(secretPath, existing);
        return existing;
      }
    }
    throw error;
  }
}

function signVisitorId(visitorId: string, secret: string): string {
  const signature = createHmac("sha256", secret)
    .update(visitorId)
    .digest("base64url");
  return `${visitorId}.${signature}`;
}

function verifySignedVisitorCookie(rawCookie: string, secret: string): string | null {
  const dotIndex = rawCookie.indexOf(".");
  if (dotIndex <= 0) return null;

  const visitorId = rawCookie.slice(0, dotIndex);
  const providedSig = rawCookie.slice(dotIndex + 1);
  if (!UUID_REGEX.test(visitorId) || !providedSig) return null;

  const expectedSig = createHmac("sha256", secret)
    .update(visitorId)
    .digest("base64url");

  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (providedBuf.length !== expectedBuf.length) return null;
  if (!timingSafeEqual(providedBuf, expectedBuf)) return null;

  return visitorId;
}

export function parseCookieHeader(cookieHeader: string | null, cookieName: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const eqIndex = part.indexOf("=");
    if (eqIndex <= 0) continue;
    const name = part.slice(0, eqIndex).trim();
    if (name === cookieName) {
      const rawValue = part.slice(eqIndex + 1).trim();
      try {
        return decodeURIComponent(rawValue);
      } catch {
        return rawValue;
      }
    }
  }
  return null;
}

export function isHttpsRequest(request: Request): boolean {
  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  if (forwardedProto) return forwardedProto === "https";
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return false;
  }
}

export function formatSetCookieHeader(cookie: CookieSettings): string {
  const parts = [
    `${cookie.name}=${encodeURIComponent(cookie.value)}`,
    `Path=${cookie.path}`,
    `Max-Age=${cookie.maxAge}`,
    `SameSite=Lax`,
    `HttpOnly`,
  ];
  if (cookie.secure) parts.push("Secure");
  return parts.join("; ");
}

/**
 * Resolves the anonymous persistent visitor from the signed cookie or issues a new one,
 * persisting/updating the visitor record in the server-side JSON store without ever resetting counters.
 */
export async function resolveOrCreateVisitor(
  request: Request,
  options?: { storePath?: string; cookieSecret?: string },
): Promise<{
  visitorId: string;
  isReturning: boolean;
  visitor: VisitorRecord;
  cookieToSet: CookieSettings | null;
}> {
  const storePath = resolveStorePath(options?.storePath);
  const secret = await getSigningSecret(storePath, options?.cookieSecret);
  const rawCookie = parseCookieHeader(request.headers.get("cookie"), VISITOR_COOKIE_NAME);
  const verifiedVisitorId = rawCookie ? verifySignedVisitorCookie(rawCookie, secret) : null;

  const isNewCookie = !verifiedVisitorId;
  const visitorId = verifiedVisitorId ?? randomUUID();
  const nowIso = new Date().toISOString();

  const { visitor, existedInStore } = await mutateTicketDatabase(storePath, (db) => {
    const existing = db.visitors[visitorId];
    if (existing) {
      existing.lastSeenAt = nowIso;
      return {
        result: { visitor: { ...existing }, existedInStore: true },
        dirty: true,
      };
    }

    const created: VisitorRecord = {
      visitorId,
      submissionCount: 0,
      createdAt: nowIso,
      lastSeenAt: nowIso,
      lastSubmittedAt: null,
      submittedTicketKeys: [],
    };
    db.visitors[visitorId] = created;
    return {
      result: { visitor: { ...created }, existedInStore: false },
      dirty: true,
    };
  });

  const cookieToSet: CookieSettings | null = isNewCookie
    ? {
        name: VISITOR_COOKIE_NAME,
        value: signVisitorId(visitorId, secret),
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: VISITOR_COOKIE_MAX_AGE_SECONDS,
        secure: isHttpsRequest(request),
      }
    : null;

  return {
    visitorId,
    isReturning: !isNewCookie && existedInStore,
    visitor,
    cookieToSet,
  };
}
