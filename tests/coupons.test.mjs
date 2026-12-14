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
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  createDistributedRateLimiter,
  createRateLimiter,
  getClientIp,
} from "../src/lib/rate-limit.ts";
import {
  formatSetCookieHeader,
  readTicketDatabase,
  VISITOR_COOKIE_NAME,
} from "../src/lib/ticket-store.ts";
import {
  ALREADY_USED_MESSAGE,
  PENDING_MANUAL_MESSAGE,
  getVisitorStatusSnapshot,
  processVerifyRequest,
} from "../src/lib/verify-service.ts";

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

const TEST_ENV = {
  NODE_ENV: "test",
  EMAILJS_SERVICE_ID: "svc_test",
  EMAILJS_TEMPLATE_ID: "tpl_test",
  EMAILJS_PUBLIC_KEY: "pub_test",
  EMAILJS_PRIVATE_KEY: "priv_test",
  VERIFICATION_EMAIL_TO: "manual@example.com",
};

function createUnlimitedLimiter() {
  return {
    async check() {
      return {
        allowed: true,
        limit: 100,
        remaining: 99,
        resetAtMs: Date.now() + 60_000,
        retryAfterSeconds: 0,
      };
    },
  };
}

function buildVerifyRequest(payload, cookieHeader) {
  const headers = new Headers({
    "Content-Type": "application/json",
    host: "localhost:3000",
  });
  if (cookieHeader) headers.set("cookie", cookieHeader);
  return new Request("http://localhost:3000/api/verify", {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
}

test("anonymous visitor cookie persists across refreshes, handles first 3 manual checks, blocks duplicates and cashed tickets", async () => {
  const tmpDir = await mkdtemp(path.join(os.tmpdir(), "coupket-store-"));
  const storePath = path.join(tmpDir, "tickets.json");
  const cookieSecret = "test-secret-key-for-hmac-signing";

  try {
    // Pre-populate an existing JSON file with an already cashed ticket to ensure existing data is preserved & completed
    await writeFile(
      storePath,
      JSON.stringify(
        {
          version: 1,
          visitors: {},
          tickets: {
            "transcash:999988887777": {
              ticketKey: "transcash:999988887777",
              couponId: "transcash",
              couponName: "Transcash",
              couponCode: "999988887777",
              amount: "50",
              purchaseDate: "2026-12-01",
              purchaseTime: "10:00",
              status: "cashed",
              submittedByVisitorId: "legacy-visitor",
              submissionNumberForVisitor: 1,
              createdAt: "2026-12-01T10:00:00.000Z",
              updatedAt: "2026-12-01T10:00:00.000Z",
              emailSent: true,
              emailSentAt: "2026-12-01T10:00:00.000Z",
              attemptsCount: 1,
              history: [],
            },
          },
          history: [],
        },
        null,
        2,
      ),
      "utf8",
    );

    const sentEmails = [];
    const mockFetch = async (_url, init) => {
      sentEmails.push(JSON.parse(String(init?.body ?? "{}")));
      return new Response(JSON.stringify({ status: 200 }), { status: 200 });
    };

    const limiter = createUnlimitedLimiter();
    const nowMs = Date.UTC(2026, 11, 14, 12, 0, 0);

    // 1. Initial visit issues secure HttpOnly signed cookie
    const visit1 = await getVisitorStatusSnapshot(
      new Request("https://coupket.example/api/visitor"),
      { storePath, cookieSecret },
    );
    assert.equal(visit1.status, 200);
    assert.equal(visit1.body.isReturning, false);
    assert.equal(visit1.body.submissionCount, 0);
    assert.ok(visit1.cookieToSet);
    assert.equal(visit1.cookieToSet.name, VISITOR_COOKIE_NAME);
    assert.equal(visit1.cookieToSet.httpOnly, true);
    assert.equal(visit1.cookieToSet.sameSite, "lax");
    assert.equal(visit1.cookieToSet.secure, true);

    const cookieHeader = `${visit1.cookieToSet.name}=${encodeURIComponent(visit1.cookieToSet.value)}`;

    // 2. First 3 eligible submissions always display pending message & send manual verification email
    const codes = ["111122223333", "222233334444", "333344445555"];
    for (let i = 0; i < codes.length; i++) {
      const res = await processVerifyRequest(
        buildVerifyRequest(
          {
            couponId: "transcash",
            couponCode: codes[i],
            amount: "50",
            purchaseDate: "2020-01-01", // even > 48h, first 3 go to manual verification
            purchaseTime: "10:00",
            timezoneOffsetMinutes: 0,
          },
          cookieHeader,
        ),
        { storePath, cookieSecret, fetchFn: mockFetch, limiter, env: TEST_ENV, nowMs },
      );
      assert.equal(res.status, 200);
      assert.equal(res.body.ok, true);
      assert.equal(res.body.status, "pending_manual");
      assert.equal(res.body.message, PENDING_MANUAL_MESSAGE);
      assert.equal(res.body.submissionCount, i + 1);
      assert.equal(res.cookieToSet, null);
    }
    assert.equal(sentEmails.length, 3);
    assert.equal(sentEmails[0].template_params.coupon_code, "111122223333");

    // 3. Page refresh / new visit preserves counter and does not reset it
    const refreshVisit = await getVisitorStatusSnapshot(
      new Request("https://coupket.example/api/visitor", {
        headers: { cookie: cookieHeader },
      }),
      { storePath, cookieSecret },
    );
    assert.equal(refreshVisit.body.isReturning, true);
    assert.equal(refreshVisit.body.submissionCount, 3);
    assert.equal(refreshVisit.body.remainingManualChecks, 0);
    assert.equal(refreshVisit.cookieToSet, null);

    // 4. Duplicate submission (with spaces) & pre-existing cashed ticket are blocked without sending email
    const dupRes = await processVerifyRequest(
      buildVerifyRequest(
        {
          couponId: "transcash",
          couponCode: "1111 2222 3333",
          amount: "50",
          purchaseDate: "2026-12-14",
          purchaseTime: "10:00",
          timezoneOffsetMinutes: 0,
        },
        cookieHeader,
      ),
      { storePath, cookieSecret, fetchFn: mockFetch, limiter, env: TEST_ENV, nowMs },
    );
    assert.equal(dupRes.status, 409);
    assert.equal(dupRes.body.status, "already_used");
    assert.equal(dupRes.body.error, ALREADY_USED_MESSAGE);
    assert.equal(sentEmails.length, 3);

    const cashedRes = await processVerifyRequest(
      buildVerifyRequest(
        {
          couponId: "transcash",
          couponCode: "999988887777",
          amount: "50",
          purchaseDate: "2026-12-14",
          purchaseTime: "10:00",
          timezoneOffsetMinutes: 0,
        },
        cookieHeader,
      ),
      { storePath, cookieSecret, fetchFn: mockFetch, limiter, env: TEST_ENV, nowMs },
    );
    assert.equal(cashedRes.status, 409);
    assert.equal(cashedRes.body.error, ALREADY_USED_MESSAGE);
    assert.equal(sentEmails.length, 3);

    // 5. 4th eligible submission after the first 3 uses standard evaluation (VALIDE within 48h)
    const fourthRes = await processVerifyRequest(
      buildVerifyRequest(
        {
          couponId: "transcash",
          couponCode: "444455556666",
          amount: "100",
          purchaseDate: "2026-12-14",
          purchaseTime: "11:00",
          timezoneOffsetMinutes: 0,
        },
        cookieHeader,
      ),
      { storePath, cookieSecret, fetchFn: mockFetch, limiter, env: TEST_ENV, nowMs },
    );
    assert.equal(fourthRes.status, 200);
    assert.equal(fourthRes.body.ok, true);
    assert.equal(fourthRes.body.result, "VALIDE");
    assert.equal(fourthRes.body.submissionCount, 4);
    assert.equal(sentEmails.length, 4);

    // 6. Tampered cookie cannot bypass or reset counter — gets treated as a new visitor ID
    const tamperedCookie = `${VISITOR_COOKIE_NAME}=00000000-0000-4000-8000-000000000000.invalidsig`;
    const tamperedVisit = await getVisitorStatusSnapshot(
      new Request("https://coupket.example/api/visitor", {
        headers: { cookie: tamperedCookie },
      }),
      { storePath, cookieSecret },
    );
    assert.ok(tamperedVisit.cookieToSet);
    assert.notEqual(
      tamperedVisit.cookieToSet.value.split(".")[0],
      "00000000-0000-4000-8000-000000000000",
    );

    // Verify JSON store contents on disk
    const rawJson = JSON.parse(await readFile(storePath, "utf8"));
    assert.ok(rawJson.tickets["transcash:999988887777"]);
    assert.equal(rawJson.tickets["transcash:999988887777"].status, "cashed");
    assert.equal(rawJson.tickets["transcash:999988887777"].attemptsCount, 2);
    assert.equal(
      rawJson.tickets["transcash:111122223333"].status,
      "pending_manual_verification",
    );
    assert.equal(rawJson.tickets["transcash:444455556666"].status, "valid");
    assert.ok(rawJson.history.length >= 6);
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test("concurrent identical submissions and simultaneous visitor submissions remain consistent and send no duplicate emails", async () => {
  const tmpDir = await mkdtemp(path.join(os.tmpdir(), "coupket-conc-"));
  const storePath = path.join(tmpDir, "tickets.json");
  const cookieSecret = "conc-secret";

  try {
    let emailCalls = 0;
    const slowMockFetch = async () => {
      emailCalls += 1;
      await new Promise((resolve) => setTimeout(resolve, 35));
      return new Response(JSON.stringify({ status: 200 }), { status: 200 });
    };

    const limiter = createUnlimitedLimiter();
    const nowMs = Date.UTC(2026, 11, 14, 12, 0, 0);

    const visit = await getVisitorStatusSnapshot(
      new Request("http://localhost:3000/api/visitor"),
      { storePath, cookieSecret },
    );
    const cookieHeader = `${visit.cookieToSet.name}=${encodeURIComponent(visit.cookieToSet.value)}`;

    // Fire 2 simultaneous requests for the exact same ticket
    const [r1, r2] = await Promise.all([
      processVerifyRequest(
        buildVerifyRequest(
          {
            couponId: "pcs",
            couponCode: "PC4829173X",
            amount: "50",
            purchaseDate: "2026-12-14",
            purchaseTime: "10:00",
            timezoneOffsetMinutes: 0,
          },
          cookieHeader,
        ),
        { storePath, cookieSecret, fetchFn: slowMockFetch, limiter, env: TEST_ENV, nowMs },
      ),
      processVerifyRequest(
        buildVerifyRequest(
          {
            couponId: "pcs",
            couponCode: "pc48 2917 3x",
            amount: "50",
            purchaseDate: "2026-12-14",
            purchaseTime: "10:00",
            timezoneOffsetMinutes: 0,
          },
          cookieHeader,
        ),
        { storePath, cookieSecret, fetchFn: slowMockFetch, limiter, env: TEST_ENV, nowMs },
      ),
    ]);

    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [200, 409]);
    assert.equal(emailCalls, 1);

    // Fire 3 simultaneous requests for 3 distinct tickets from the same visitor (counter currently at 1)
    const [d1, d2, d3] = await Promise.all([
      processVerifyRequest(
        buildVerifyRequest(
          {
            couponId: "neosurf",
            couponCode: "NS11111111",
            amount: "30",
            purchaseDate: "2026-12-14",
            purchaseTime: "10:00",
            timezoneOffsetMinutes: 0,
          },
          cookieHeader,
        ),
        { storePath, cookieSecret, fetchFn: slowMockFetch, limiter, env: TEST_ENV, nowMs },
      ),
      processVerifyRequest(
        buildVerifyRequest(
          {
            couponId: "neosurf",
            couponCode: "NS22222222",
            amount: "30",
            purchaseDate: "2026-12-14",
            purchaseTime: "10:00",
            timezoneOffsetMinutes: 0,
          },
          cookieHeader,
        ),
        { storePath, cookieSecret, fetchFn: slowMockFetch, limiter, env: TEST_ENV, nowMs },
      ),
      processVerifyRequest(
        buildVerifyRequest(
          {
            couponId: "neosurf",
            couponCode: "NS33333333",
            amount: "30",
            purchaseDate: "2026-12-14",
            purchaseTime: "10:00",
            timezoneOffsetMinutes: 0,
          },
          cookieHeader,
        ),
        { storePath, cookieSecret, fetchFn: slowMockFetch, limiter, env: TEST_ENV, nowMs },
      ),
    ]);

    assert.equal(emailCalls, 4);
    const counts = [d1.body.submissionCount, d2.body.submissionCount, d3.body.submissionCount].sort(
      (a, b) => Number(a) - Number(b),
    );
    assert.deepEqual(counts, [2, 3, 4]);

    const pendingCount = [d1, d2, d3].filter(
      (r) => r.body.status === "pending_manual",
    ).length;
    const autoCount = [d1, d2, d3].filter(
      (r) => r.body.result === "VALIDE",
    ).length;
    assert.equal(pendingCount, 2);
    assert.equal(autoCount, 1);

    const db = await readTicketDatabase(storePath);
    const visitorId = visit.cookieToSet.value.split(".")[0];
    assert.equal(db.visitors[visitorId].submissionCount, 4);
    assert.equal(db.visitors[visitorId].submittedTicketKeys.length, 4);
    assert.ok(formatSetCookieHeader(visit.cookieToSet).includes("HttpOnly"));
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test("email delivery failure does not lock the ticket or increment visitor counter", async () => {
  const tmpDir = await mkdtemp(path.join(os.tmpdir(), "coupket-fail-"));
  const storePath = path.join(tmpDir, "tickets.json");
  const cookieSecret = "fail-secret";

  try {
    const failingFetch = async () => new Response("Upstream error", { status: 500 });
    const okFetch = async () => new Response("OK", { status: 200 });
    const limiter = createUnlimitedLimiter();
    const nowMs = Date.UTC(2026, 11, 14, 12, 0, 0);

    const visit = await getVisitorStatusSnapshot(
      new Request("http://localhost:3000/api/visitor"),
      { storePath, cookieSecret },
    );
    const cookieHeader = `${visit.cookieToSet.name}=${encodeURIComponent(visit.cookieToSet.value)}`;

    const failedRes = await processVerifyRequest(
      buildVerifyRequest(
        {
          couponId: "transcash",
          couponCode: "555566667777",
          amount: "50",
          purchaseDate: "2026-12-14",
          purchaseTime: "10:00",
          timezoneOffsetMinutes: 0,
        },
        cookieHeader,
      ),
      { storePath, cookieSecret, fetchFn: failingFetch, limiter, env: TEST_ENV, nowMs },
    );
    assert.equal(failedRes.status, 502);

    // Retry with same ticket succeeds and becomes submission #1
    const retryRes = await processVerifyRequest(
      buildVerifyRequest(
        {
          couponId: "transcash",
          couponCode: "555566667777",
          amount: "50",
          purchaseDate: "2026-12-14",
          purchaseTime: "10:00",
          timezoneOffsetMinutes: 0,
        },
        cookieHeader,
      ),
      { storePath, cookieSecret, fetchFn: okFetch, limiter, env: TEST_ENV, nowMs },
    );
    assert.equal(retryRes.status, 200);
    assert.equal(retryRes.body.status, "pending_manual");
    assert.equal(retryRes.body.submissionCount, 1);
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});
