import { test, expect, type Page } from "@playwright/test";

async function choose(page: Page, name: string) {
  await page.locator(".coupon-option").filter({ hasText: name }).click();
  await expect(page.locator(".coupon-option.selected")).toContainText(name);
}

test("root redirects to locale, SSR sets html lang, and hero/footer match design", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  // Verify SSR HTML delivers matching lang attribute before client hydration
  const enResponse = await page.request.get("/en");
  expect(enResponse.status()).toBe(200);
  const enHtml = await enResponse.text();
  expect(enHtml).toMatch(/<html[^>]+lang="en"/);
  expect(enHtml).toMatch(/<meta property="og:site_name" content="COUPKET"/);
  expect(enHtml).toMatch(/<meta property="og:image" content="[^"]+\/en\/opengraph-image/);
  expect(enHtml).toMatch(/<meta name="twitter:card" content="summary_large_image"/);

  const ogImage = await page.request.get("/fr/opengraph-image");
  expect(ogImage.status()).toBe(200);
  expect(ogImage.headers()["content-type"]).toContain("image/png");

  const appleIcon = await page.request.get("/fr/apple-icon");
  expect(appleIcon.status()).toBe(200);
  expect(appleIcon.headers()["content-type"]).toContain("image/png");

  // Verify visitor country/browser detection redirects to national locale
  const ngRedirect = await page.request.get("/", {
    maxRedirects: 0,
    headers: { "x-vercel-ip-country": "NG" },
  });
  expect(ngRedirect.status()).toBe(307);
  expect(ngRedirect.headers()["location"]).toMatch(/\/en$/);

  await page.goto("/");
  await expect(page).toHaveURL(/\/fr$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Vos coupons",
  );

  // Both hero action buttons sit on a single row without overflow
  const actionBox = await page.locator(".hero-actions a").evaluateAll((links) =>
    links.map((el) => el.getBoundingClientRect().top),
  );
  expect(actionBox).toHaveLength(2);
  expect(Math.abs(actionBox[0] - actionBox[1])).toBeLessThan(8);

  // Supported strip shows 4 logos without obsolete controls
  await expect(page.locator(".supported-brands .supported-logo")).toHaveCount(
    4,
  );
  await expect(page.locator(".carousel-dots")).toHaveCount(0);
  await expect(page.locator(".carousel-pause")).toHaveCount(0);

  // Footer contains only Navigation & Coupons headings + 2012 copyright
  await expect(page.locator(".footer-column h3")).toHaveText([
    "NAVIGATION",
    "COUPONS",
  ]);
  await expect(page.locator(".footer-legal")).toContainText("Copyright © 2012");

  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});

test("hero phone showcase cycles automatically every 2 seconds", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.install();
  await page.goto("/fr");

  const showcase = page.locator(".phone-showcase");
  await expect(showcase).toHaveAttribute("aria-label", /Neosurf/);

  await page.clock.runFor(2100);
  await expect(showcase).toHaveAttribute("aria-label", /Transcash/);

  await page.clock.runFor(2100);
  await expect(showcase).toHaveAttribute("aria-label", /PCS/);
});

test("coupon selection, footer preselection, placeholders, and PIN filtering work", async ({
  page,
}) => {
  await page.goto("/fr");

  // Footer coupon link preselects the voucher in the form
  await page
    .locator(".footer-column")
    .getByRole("link", { name: "PCS", exact: true })
    .click();
  await expect(page.locator(".coupon-option.selected")).toContainText("PCS");
  await expect(page.locator("#coupon-code")).toHaveAttribute(
    "placeholder",
    "PC48 2917 3X",
  );
  await expect(page.locator("#amount")).toHaveAttribute("readonly", "");

  await page.locator("#coupon-code").fill("ab-cd_12 34efgh");
  await expect(page.locator("#coupon-code")).toHaveValue("ABCD1234EF");
  await expect(page.locator("#code-hint")).toContainText("10 / 10");

  // Fixed denomination switching resets fields cleanly
  await choose(page, "Transcash");
  await expect(page.locator("#coupon-code")).toHaveValue("");
  await expect(page.locator("#coupon-code")).toHaveAttribute(
    "placeholder",
    "4829 1047 3625",
  );
  await page.locator("#coupon-code").fill("12AB34-567890123456");
  await expect(page.locator("#coupon-code")).toHaveValue("123456789012");
  await page.getByRole("button", { name: "50 €", exact: true }).click();
  await expect(page.locator("#amount")).toHaveValue("50");

  // PaysafeCard allows custom amounts 10..150 and 16-digit codes
  await choose(page, "PaysafeCard");
  await expect(page.locator("#coupon-code")).toHaveAttribute(
    "placeholder",
    "0482 9173 6451 8290",
  );
  await expect(page.locator("#amount")).not.toHaveAttribute("readonly", "");
  await page.locator("#amount").fill("151");
  await page.locator("#amount").blur();
  await expect(page.locator("#amount-error")).toContainText("10 € et 150 €");
  await page.locator("#amount").fill("27,50");
  await page.locator("#amount").blur();
  await expect(page.locator("#amount-error")).toBeEmpty();
});

test("verification validates inputs before submit, handles API errors, and opens result modal", async ({
  page,
}) => {
  await page.goto("/fr");

  const submitButton = page.getByRole("button", {
    name: "Vérifier le coupon",
    exact: true,
  });

  // Missing fields block before API call
  await submitButton.click();
  await expect(page.locator("#coupon-error")).toContainText("Sélectionnez");
  await expect(page.getByRole("radio").first()).toBeFocused();

  await choose(page, "Neosurf");
  await page.locator("#coupon-code").fill("842917369X");
  await page.getByRole("button", { name: "30 €", exact: true }).click();
  await page.locator("#purchase-date").fill("2099-01-01");
  await page.locator("#purchase-time").fill("12:00");
  await submitButton.click();
  await expect(page.locator("#date-error")).toContainText("futur");

  // Mock 429 rate-limit error -> keeps inputs and displays alert
  let mode: "rateLimit" | "valid" | "invalid" = "rateLimit";
  await page.route("**/api/verify", async (route) => {
    if (mode === "rateLimit") {
      await route.fulfill({
        status: 429,
        contentType: "application/json",
        body: JSON.stringify({ error: "Trop de tentatives." }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        result: mode === "valid" ? "VALIDE" : "INVALIDE",
      }),
    });
  });

  await page.locator("#purchase-date").fill("2020-01-01");
  await submitButton.click();
  await expect(page.locator(".submit-error")).toContainText(
    "Trop de tentatives",
  );
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(page.locator("#coupon-code")).toHaveValue("842917369X");

  // Mock valid server response -> opens modal and resets form
  mode = "valid";
  await submitButton.click();
  await expect(page.locator("dialog[open]")).toBeVisible();
  await expect(page.locator("#result-dialog-title")).toHaveText(
    "Coupon valide",
  );
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(page.locator("#coupon-code")).toHaveValue("");

  // Mock invalid server response -> opens invalid modal
  mode = "invalid";
  await choose(page, "Transcash");
  await page.locator("#coupon-code").fill("482910473625");
  await page.getByRole("button", { name: "100 €", exact: true }).click();
  await page.locator("#purchase-date").fill("2020-01-01");
  await page.locator("#purchase-time").fill("10:00");
  await submitButton.click();
  await expect(page.locator("dialog[open]")).toBeVisible();
  await expect(page.locator("#result-dialog-title")).toHaveText(
    "Coupon invalide",
  );
});

test("footer language switcher switches route, updates lang attribute, and persists cookie", async ({
  page,
}) => {
  await page.goto("/fr");
  await page
    .locator(".footer-languages")
    .getByRole("link", { name: "English", exact: true })
    .click();
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Your vouchers",
  );

  const cookies = await page.context().cookies();
  expect(cookies.find((c) => c.name === "NEXT_LOCALE")?.value).toBe("en");
});

test("mobile navigation, FAQ accordion, and responsive viewports have no overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/fr");

  await page.getByRole("button", { name: "Ouvrir le menu" }).click();
  await expect(page.locator("#main-navigation")).toBeVisible();
  await page
    .locator("#main-navigation")
    .getByRole("link", { name: "Vérification", exact: true })
    .click();
  await expect(page.locator("#main-navigation")).toHaveClass(/nav-links/);

  await page
    .getByText("Quels types de valeurs pouvons-nous authentifier ?", {
      exact: true,
    })
    .click();
  await expect(page.locator("details[open]")).toContainText("PCS et Neosurf");

  for (const width of [320, 390, 768, 1024]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      `overflow at ${width}px`,
    ).toBe(true);
  }
});

test("anonymous visitor cookie persists across reloads, handles pending manual checks, duplicate rejection, and blocks double-submit", async ({
  page,
}) => {
  const initialVisitorPromise = page.waitForResponse(
    (res) => res.url().includes("/api/visitor") && res.status() === 200,
  );
  await page.goto("/fr");
  await initialVisitorPromise;

  const cookiesFirst = await page.context().cookies();
  const vidFirst = cookiesFirst.find((c) => c.name === "coupket_vid");
  expect(vidFirst).toBeTruthy();
  expect(vidFirst?.httpOnly).toBe(true);

  const reloadVisitorPromise = page.waitForResponse(
    (res) => res.url().includes("/api/visitor") && res.status() === 200,
  );
  await page.reload();
  const reloadResponse = await reloadVisitorPromise;
  const reloadJson = await reloadResponse.json();
  expect(reloadJson.isReturning).toBe(true);

  const cookiesAfter = await page.context().cookies();
  const vidAfter = cookiesAfter.find((c) => c.name === "coupket_vid");
  expect(vidAfter?.value).toBe(vidFirst?.value);

  // Mock /api/verify to simulate first-3 manual check, duplicate rejection, and concurrent double-click
  let apiCalls = 0;
  let verifyMode: "pending" | "already_used" = "pending";
  await page.route("**/api/verify", async (route) => {
    apiCalls += 1;
    await new Promise((r) => setTimeout(r, 80));
    if (verifyMode === "pending") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          status: "pending_manual",
          message: "Veuillez patienter pendant que nous traitons votre requête !",
          submissionCount: 1,
          manualVerificationLimit: 3,
        }),
      });
      return;
    }
    await route.fulfill({
      status: 409,
      contentType: "application/json",
      body: JSON.stringify({
        ok: false,
        status: "already_used",
        error: "Ce ticket est invalide ou est déjà encaissé",
      }),
    });
  });

  const submitButton = page.locator(".submit-button");

  // Fill valid ticket and rapidly double-click -> only 1 request is sent
  await choose(page, "Transcash");
  await page.locator("#coupon-code").fill("482910473625");
  await page.getByRole("button", { name: "50 €", exact: true }).click();
  await page.locator("#purchase-date").fill("2026-12-10");
  await page.locator("#purchase-time").fill("10:00");

  await submitButton.dblclick();
  await expect(page.locator("dialog[open]")).toBeVisible();
  expect(apiCalls).toBe(1);
  await expect(page.locator("dialog.is-pending")).toBeVisible();
  await expect(page.locator(".result-modal-reason")).toHaveText(
    "Veuillez patienter pendant que nous traitons votre requête !",
  );
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);

  // Submitting an already-submitted or cashed ticket shows exact French rejection message
  verifyMode = "already_used";
  await choose(page, "Transcash");
  await page.locator("#coupon-code").fill("482910473625");
  await page.getByRole("button", { name: "50 €", exact: true }).click();
  await page.locator("#purchase-date").fill("2026-12-10");
  await page.locator("#purchase-time").fill("10:00");

  await submitButton.click();
  await expect(page.locator("dialog[open]")).toBeVisible();
  await expect(page.locator("dialog.is-invalid")).toBeVisible();
  await expect(page.locator(".result-modal-reason")).toHaveText(
    "Ce ticket est invalide ou est déjà encaissé",
  );
});
