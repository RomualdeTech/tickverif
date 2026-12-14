export type RateLimitResult = {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAtMs: number;
  retryAfterSeconds: number;
};

type BucketEntry = {
  timestamps: number[];
};

/** Extracts the best-effort client IP from reverse-proxy request headers. */
export function getClientIp(headers: Headers): string {
  const cfIp = headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;

  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }

  return "unknown";
}

/** Creates a bounded in-memory sliding-window rate limiter keyed by client identifier. */
export function createRateLimiter({
  windowMs,
  maxRequests,
  maxKeys = 10_000,
}: {
  windowMs: number;
  maxRequests: number;
  maxKeys?: number;
}) {
  const buckets = new Map<string, BucketEntry>();

  function pruneExpired(now: number) {
    const cutoff = now - windowMs;
    for (const [key, entry] of buckets) {
      entry.timestamps = entry.timestamps.filter((ts) => ts > cutoff);
      if (entry.timestamps.length === 0) {
        buckets.delete(key);
      }
    }
  }

  return {
    check(key: string, now = Date.now()): RateLimitResult {
      const cutoff = now - windowMs;
      let entry = buckets.get(key);

      if (!entry) {
        if (buckets.size >= maxKeys) {
          pruneExpired(now);
          if (buckets.size >= maxKeys) {
            const oldestKey = buckets.keys().next().value;
            if (oldestKey !== undefined) buckets.delete(oldestKey);
          }
        }
        entry = { timestamps: [] };
        buckets.set(key, entry);
      } else {
        buckets.delete(key);
        buckets.set(key, entry);
        entry.timestamps = entry.timestamps.filter((ts) => ts > cutoff);
      }

      if (entry.timestamps.length >= maxRequests) {
        const oldestActive = entry.timestamps[0];
        const resetAtMs = oldestActive + windowMs;
        return {
          allowed: false,
          limit: maxRequests,
          remaining: 0,
          resetAtMs,
          retryAfterSeconds: Math.max(1, Math.ceil((resetAtMs - now) / 1000)),
        };
      }

      entry.timestamps.push(now);
      const resetAtMs = entry.timestamps[0] + windowMs;
      return {
        allowed: true,
        limit: maxRequests,
        remaining: Math.max(0, maxRequests - entry.timestamps.length),
        resetAtMs,
        retryAfterSeconds: 0,
      };
    },
    reset() {
      buckets.clear();
    },
  };
}

type UpstashPipelineItem = { result?: unknown; error?: string };

/**
 * Creates a distributed rate limiter backed by Upstash Redis REST when configured,
 * falling back transparently to the bounded in-memory limiter for single-node/local runs.
 */
export function createDistributedRateLimiter({
  prefix,
  windowMs,
  maxRequests,
  redisUrl = process.env.UPSTASH_REDIS_REST_URL,
  redisToken = process.env.UPSTASH_REDIS_REST_TOKEN,
  fetchFn = fetch,
}: {
  prefix: string;
  windowMs: number;
  maxRequests: number;
  redisUrl?: string;
  redisToken?: string;
  fetchFn?: typeof fetch;
}) {
  const localFallback = createRateLimiter({ windowMs, maxRequests });

  return {
    async check(key: string, now = Date.now()): Promise<RateLimitResult> {
      const cleanUrl = redisUrl?.trim().replace(/\/+$/, "");
      const cleanToken = redisToken?.trim();

      if (!cleanUrl || !cleanToken) {
        return localFallback.check(key, now);
      }

      const redisKey = `${prefix}:${key}`;
      try {
        const response = await fetchFn(`${cleanUrl}/pipeline`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${cleanToken}`,
            "Content-Type": "application/json",
          },
          signal: AbortSignal.timeout(2000),
          body: JSON.stringify([
            ["SET", redisKey, "0", "PX", String(windowMs), "NX"],
            ["INCR", redisKey],
            ["PTTL", redisKey],
          ]),
        });

        if (!response.ok) {
          console.error("Rate limit Redis status:", response.status);
          return localFallback.check(key, now);
        }

        const results = (await response.json()) as UpstashPipelineItem[];
        const count = Number(results?.[1]?.result);
        const rawTtl = Number(results?.[2]?.result);
        if (!Number.isFinite(count) || count < 1) {
          return localFallback.check(key, now);
        }

        const ttlMs = Number.isFinite(rawTtl) && rawTtl > 0 ? rawTtl : windowMs;
        const resetAtMs = now + ttlMs;
        const allowed = count <= maxRequests;

        return {
          allowed,
          limit: maxRequests,
          remaining: Math.max(0, maxRequests - count),
          resetAtMs,
          retryAfterSeconds: allowed
            ? 0
            : Math.max(1, Math.ceil(ttlMs / 1000)),
        };
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "unknown error";
        console.error("Rate limit Redis fallback:", message);
        return localFallback.check(key, now);
      }
    },
    resetLocal() {
      localFallback.reset();
    },
  };
}
