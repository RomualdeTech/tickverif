import test from "node:test";
import assert from "node:assert/strict";
import {
  COUPONS,
  COUPON_VALIDITY_WINDOW_MS,
  evaluateCouponVerification,
  findCoupon,
  isValidCouponCode,
  parsePurchaseTimestamp,
  validateAmount,
} from "../src/lib/coupons.ts";
import {
  createDistributedRateLimiter,
  createRateLimiter,
  getClientIp,
} from "../src/lib/rate-limit.ts";

test("fixed denomination coupons reject amounts outside their respective lists", () => {
  for (const coupon of COUPONS.filter((item) => item.id !== "paysafecard")) {
    for (const amount of coupon.amounts)
      assert.equal(validateAmount(coupon, String(amount)), null);
    assert.ok(validateAmount(coupon, "21"));
    assert.ok(validateAmount(coupon, "10.50"));
  }
});

test("PaysafeCard accepts both boundaries and cents with a comma or point", () => {
  const coupon = COUPONS.find((item) => item.id === "paysafecard");
  assert.ok(coupon);
  for (const amount of ["10", "150", "10.01", "149,99", "27,50"])
    assert.equal(validateAmount(coupon, amount), null);
  for (const amount of ["9.99", "150.01", "0", "-10", "12.345"])
    assert.ok(validateAmount(coupon, amount));
});

test("empty amounts, scientific notation and non-numeric strings are rejected", () => {
  for (const coupon of COUPONS) {
    for (const amount of ["", " ", "1e2", "Infinity", "abc", "50 euros"])
      assert.ok(validateAmount(coupon, amount));
  }
});

test("server-side coupon lookup and code format validation enforce exact rules", () => {
  const transcash = findCoupon("transcash");
  const pcs = findCoupon("PCS");
  assert.ok(transcash && pcs);
  assert.equal(findCoupon("unknown"), undefined);

  assert.equal(isValidCouponCode(transcash, "4829 1047 3625"), true);
  assert.equal(isValidCouponCode(transcash, "48291047362A"), false);
  assert.equal(isValidCouponCode(transcash, "48291047"), false);

  assert.equal(isValidCouponCode(pcs, "pc48 2917 3x"), true);
  assert.equal(isValidCouponCode(pcs, "PC48-29173X"), false);
});

test("purchase timestamp parsing and 48h verification evaluation reject invalid or future dates", () => {
  assert.equal(parsePurchaseTimestamp("2026-02-31", "12:00", 0), null);
  assert.equal(parsePurchaseTimestamp("2026-12-14", "25:00", 0), null);
  assert.equal(parsePurchaseTimestamp("2026-12-14", "12:00", 9999), null);

  const ts = parsePurchaseTimestamp("2026-12-14", "02:30", -60);
  assert.equal(ts, Date.UTC(2026, 11, 14, 1, 30, 0));

  const now = Date.UTC(2026, 11, 14, 2, 0, 0);
  assert.deepEqual(evaluateCouponVerification(now - 60_000, now), {
    valid: true,
    future: false,
  });
  assert.deepEqual(
    evaluateCouponVerification(now - COUPON_VALIDITY_WINDOW_MS - 1, now),
    { valid: false, future: false },
  );
  assert.deepEqual(evaluateCouponVerification(now + 120_000, now), {
    valid: false,
    future: true,
  });
});

test("sliding window rate limiter blocks after maxRequests and resets after window", () => {
  const limiter = createRateLimiter({ windowMs: 60_000, maxRequests: 2 });
  assert.equal(limiter.check("1.2.3.4", 1000).allowed, true);
  assert.equal(limiter.check("1.2.3.4", 2000).allowed, true);
  const blocked = limiter.check("1.2.3.4", 3000);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.ok(blocked.retryAfterSeconds >= 58);

  // Other IP is unaffected
  assert.equal(limiter.check("5.6.7.8", 3000).allowed, true);

  // Allowed again once window expires
  assert.equal(limiter.check("1.2.3.4", 62_000).allowed, true);

  const headers = new Headers({ "x-forwarded-for": "203.0.113.5, 10.0.0.1" });
  assert.equal(getClientIp(headers), "203.0.113.5");
});

test("distributed rate limiter uses Upstash REST pipeline and falls back cleanly on error", async () => {
  const calls = [];
  const limiter = createDistributedRateLimiter({
    prefix: "test:verify",
    windowMs: 60_000,
    maxRequests: 2,
    redisUrl: "https://redis.example.com/",
    redisToken: "secret-token",
    fetchFn: async (url, init) => {
      calls.push({ url, init });
      if (calls.length === 1) {
        return new Response(
          JSON.stringify([
            { result: "OK" },
            { result: 1 },
            { result: 60000 },
          ]),
          { status: 200 },
        );
      }
      if (calls.length === 2) {
        return new Response(
          JSON.stringify([
            { result: null },
            { result: 3 },
            { result: 42000 },
          ]),
          { status: 200 },
        );
      }
      throw new Error("Redis unavailable");
    },
  });

  const first = await limiter.check("198.51.100.9", 1000);
  assert.equal(first.allowed, true);
  assert.equal(first.remaining, 1);
  assert.equal(calls[0].url, "https://redis.example.com/pipeline");

  const blocked = await limiter.check("198.51.100.9", 2000);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.equal(blocked.retryAfterSeconds, 42);

  // Graceful fallback to local limiter if Upstash errors
  const fallback = await limiter.check("198.51.100.9", 3000);
  assert.equal(fallback.allowed, true);
});
