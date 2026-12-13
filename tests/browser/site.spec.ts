import { test, expect, type Page } from "@playwright/test";

async function choose(page: Page, name: string) {
  await page.locator(".coupon-option").filter({ hasText: name }).click();
  await expect(page.locator(".coupon-option.selected")).toContainText(name);
}

test("professional copy without fabricated guarantees or obsolete labels", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Vos coupons",
  );
  await expect(page.locator("body")).not.toContainText(
    /démo|démonstration|pédagogique|prototype|simulation|fictif|PCI-DSS|ISO\/IEC|48 heures/i,
  );
  await expect(page.locator('meta[name="description"]')).not.toHaveAttribute(
    "content",
    /démo|pédagogique|prototype/i,
  );
  await expect(page.locator("#service-status")).toHaveCount(0);
  await expect(page.locator("tbody tr")).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: "test-results/desktop.png", fullPage: true });
  expect(errors).toEqual([]);
});

test("the three fixed denomination formats reset the selection correctly", async ({
  page,
}) => {
  await page.goto("/");
  const cases = [
    ["Transbillet", [20, 50, 100, 150, 200, 250, 500], "12 chiffres"],
    ["PCO", [20, 50, 100, 150, 250], "10 chiffres ou lettres"],
    ["NeoCard", [10, 15, 30, 50, 100], "10 chiffres ou lettres"],
  ] as const;
  for (const [name, amounts, placeholder] of cases) {
    await choose(page, name);
    await expect(page.locator("#amount")).toHaveValue("");
    await expect(page.locator("#amount")).toHaveAttribute("readonly", "");
    await expect(page.locator("#coupon-code")).toBeEnabled();
    await expect(page.locator("#coupon-code")).toHaveAttribute(
      "placeholder",
      placeholder,
    );
    expect(
      await page.locator(".amount-options button").allTextContents(),
    ).toEqual(amounts.map((amount) => `${amount} €`));
    await page.getByRole("button", { name: "50 €", exact: true }).click();
    await expect(page.locator("#amount")).toHaveValue("50");
  }
});

test("Paysafebillet custom amounts validate on blur and predefined amounts clear errors", async ({
  page,
}) => {
  await page.goto("/");
  await choose(page, "Paysafebillet");
  await expect(page.locator("#coupon-code")).toHaveAttribute(
    "placeholder",
    "16 chiffres",
  );
  await expect(page.locator("#amount")).not.toHaveAttribute("readonly", "");
  await page.locator("#amount").fill("151");
  await page.locator("#amount").blur();
  await expect(page.locator("#amount-error")).toContainText("10 € et 150 €");
  await page.locator("#amount").fill("27,50");
  await page.locator("#amount").blur();
  await expect(page.locator("#amount-error")).toBeEmpty();
  await page.getByRole("button", { name: "25 €", exact: true }).click();
  await expect(page.locator("#amount")).toHaveValue("25");
});

test("local input checks do not transmit data or claim coupon validity", async ({
  page,
}) => {
  await page.goto("/");
  await choose(page, "Transbillet");
  const requests: string[] = [];
  page.on("request", (request) => {
    if (
      ["fetch", "xhr"].includes(request.resourceType()) ||
      request.method() === "POST"
    )
      requests.push(request.url());
  });
  await page.getByRole("button", { name: "50 €", exact: true }).click();
  await page.locator("#coupon-code").fill("000000000000");
  await page.locator("#purchase-date").fill("2020-01-01");
  await page.locator("#purchase-time").fill("12:00");
  await page.locator("#purchase-time").press("Enter");
  await expect(page.locator("#coupon-code")).toHaveAttribute(
    "type",
    "password",
  );
  await expect(
    page.getByRole("button", { name: "Vérifier le coupon", exact: true }),
  ).toBeEnabled();
  await expect(page.getByRole("status")).toContainText(
    "Contrôle de saisie terminé",
  );
  await expect(page.getByRole("status")).toContainText(
    "Aucune vérification du coupon n’a été effectuée",
  );
  await expect(page.locator("tbody tr")).toHaveCount(0);
  await expect(page.locator("form")).toHaveCount(0);
  expect(requests).toEqual([]);
  expect(
    await page.evaluate(() => [localStorage.length, sessionStorage.length]),
  ).toEqual([0, 0]);
  await choose(page, "PCO");
  await expect(page.locator("#coupon-code")).toHaveValue("");
  await expect(page.getByRole("status")).toHaveCount(0);
});

test("green action button checks required fields and all four PIN formats", async ({
  page,
}) => {
  await page.goto("/");
  const action = page.getByRole("button", {
    name: "Vérifier le coupon",
    exact: true,
  });
  await expect(action).toBeEnabled();
  await expect(action).toHaveCSS("background-color", "rgb(22, 131, 74)");
  await action.click();
  await expect(page.locator("#coupon-error")).toContainText("Sélectionnez");
  await expect(page.getByRole("radio").first()).toBeFocused();
  const fixtures = [
    ["Transbillet", "000000000000", "XXXXXXXXXXXX"],
    ["PCO", "TEST000001", "TEST-00001"],
    ["NeoCard", "test000001", "000-000"],
    ["Paysafebillet", "0000000000000000", "000000000000000"],
  ];
  for (const [name, valid, invalid] of fixtures) {
    await choose(page, name);
    await page.getByRole("button", { name: "50 €", exact: true }).click();
    await page.locator("#purchase-date").fill("2020-01-01");
    await page.locator("#purchase-time").fill("12:00");
    await page.locator("#coupon-code").fill(invalid);
    await action.click();
    await expect(page.locator("#code-error")).not.toBeEmpty();
    await expect(page.locator("#coupon-code")).toBeFocused();
    await expect(page.getByRole("status")).toHaveCount(0);
    await page.locator("#coupon-code").fill(valid);
    await action.click();
    await expect(page.getByRole("status")).toContainText(
      "Contrôle de saisie terminé",
    );
  }
  await page.locator("#purchase-date").fill("2099-01-01");
  await action.click();
  await expect(page.locator("#date-error")).toContainText("futur");
  await expect(page.getByRole("status")).toHaveCount(0);
});

test("PIN input filters characters and stops at each coupon limit", async ({
  page,
}) => {
  await page.goto("/");
  await choose(page, "Transbillet");
  await page.locator("#coupon-code").fill("12AB34-567890123456");
  await expect(page.locator("#coupon-code")).toHaveValue("123456789012");
  await expect(page.locator("#code-hint")).toContainText("12 / 12");

  await choose(page, "PCO");
  await page.locator("#coupon-code").fill("ab-cd_12 34efgh");
  await expect(page.locator("#coupon-code")).toHaveValue("ABCD1234EF");
  await expect(page.locator("#code-hint")).toContainText("10 / 10");

  await choose(page, "NeoCard");
  await page.locator("#coupon-code").fill("neocard-123456");
  await expect(page.locator("#coupon-code")).toHaveValue("NEOCARD123");

  await choose(page, "Paysafebillet");
  await page.locator("#coupon-code").fill("1234 5678 ABCD 9012 34567");
  await expect(page.locator("#coupon-code")).toHaveValue("1234567890123456");
  await expect(page.locator("#code-hint")).toContainText("16 / 16");
});

test("hero video covers desktop, tablet and mobile without page overflow", async ({
  page,
}) => {
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 820, height: 1180 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/");
    const metrics = await page
      .locator(".hero-background video")
      .evaluate((video) => {
        const style = getComputedStyle(video);
        const videoRect = video.getBoundingClientRect();
        const heroRect = video.closest(".hero")!.getBoundingClientRect();
        return {
          fit: style.objectFit,
          position: style.objectPosition,
          videoWidth: videoRect.width,
          videoHeight: videoRect.height,
          heroWidth: heroRect.width,
          heroHeight: heroRect.height,
          overflow: document.documentElement.scrollWidth > innerWidth,
        };
      });
    expect(metrics.fit).toBe("cover");
    expect(metrics.videoWidth).toBeGreaterThanOrEqual(metrics.heroWidth);
    expect(metrics.videoHeight).toBeGreaterThanOrEqual(metrics.heroHeight - 2);
    expect(metrics.overflow).toBe(false);
  }
});

test("carousel has no global card, retains its controls and shares the image tilt", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".coupon-showcase")).toHaveCSS(
    "background-color",
    "rgba(0, 0, 0, 0)",
  );
  await expect(page.locator(".coupon-showcase")).toHaveCSS(
    "box-shadow",
    "none",
  );
  await expect(page.locator(".coupon-showcase")).toHaveCSS(
    "border-top-width",
    "0px",
  );
  await expect(page.locator(".showcase-footer")).toBeVisible();
  await expect(page.locator(".carousel-dots button")).toHaveCount(4);
  const angle = await page
    .locator(".carousel-slide.is-active .coupon-artwork")
    .evaluate((element) => {
      const matrix = new DOMMatrix(getComputedStyle(element).transform);
      return (Math.atan2(matrix.b, matrix.a) * 180) / Math.PI;
    });
  expect(angle).toBeCloseTo(-7, 2);
  expect(
    await page.locator(".coupon-option .coupon-symbol").allTextContents(),
  ).toEqual(["TB", "PC", "NC", "PB"]);
  await page.locator(".hero").screenshot({ path: "test-results/hero.png" });
});

test("carousel still advances, pauses and displays four formats", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.install();
  await page.goto("/");
  await choose(page, "Transbillet");
  await page.getByRole("button", { name: "Afficher Transbillet" }).click();
  await page.locator(".carousel-dots button").first().blur();
  await page.mouse.move(0, 0);
  await page.waitForTimeout(100);
  await page.clock.fastForward(5100);
  await expect(page.locator(".carousel-slide.is-active")).toContainText("PCO");
  await page
    .getByRole("button", { name: "Mettre le carrousel en pause" })
    .click();
  await page.mouse.move(0, 0);
  await page.locator(".carousel-pause").blur();
  await page.clock.fastForward(11000);
  await expect(page.locator(".carousel-slide.is-active")).toContainText("PCO");
  await page.getByRole("button", { name: "Afficher NeoCard" }).click();
  await expect(page.locator(".carousel-slide.is-active")).toContainText(
    "NeoCard",
  );
  expect(
    await page
      .locator("video")
      .evaluate(
        (video: HTMLVideoElement) =>
          video.loop && video.muted && video.playsInline,
      ),
  ).toBe(true);
});

test("mobile navigation and all sections fit narrow viewports", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Ouvrir le menu" }).click();
  await expect(page.getByRole("navigation")).toBeVisible();
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Vérification", exact: true })
    .click();
  await expect(page.getByRole("navigation")).toBeHidden();
  await choose(page, "NeoCard");
  await page.getByRole("button", { name: "15 €", exact: true }).click();
  await expect(page.locator("#amount")).toHaveValue("15");
  await page.evaluate(() => {
    (document.activeElement as HTMLElement)?.blur();
    window.scrollTo(0, 0);
  });
  await page.screenshot({ path: "test-results/mobile.png", fullPage: true });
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

test("reduced motion and factual FAQ remain available", async ({ page }) => {
  await page.goto("/");
  expect(
    await page
      .locator("video")
      .evaluate((video: HTMLVideoElement) => video.paused),
  ).toBe(true);
  await page.getByRole("button", { name: "Afficher Paysafebillet" }).click();
  await expect(page.locator(".carousel-slide.is-active")).toContainText(
    "Paysafebillet",
  );
  await page
    .getByText("La date d’achat garantit-elle la validité ?", { exact: true })
    .click();
  await expect(page.locator("details[open]")).toContainText(
    "Seule une vérification auprès du service émetteur",
  );
});
