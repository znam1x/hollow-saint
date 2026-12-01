import { PrismaClient } from "@prisma/client";
import { expect, test, type Page, type Response } from "@playwright/test";

// Needs the seeded database (npm run db:seed): meridian-band costs £120.00 (12000 pence).
// Every order made here uses an e-mail ending in @e2e.test, and they are all deleted afterwards.

const CART_KEY = "hollow-saint-cart";
const E2E_DOMAIN = "@e2e.test";

const READY = { kind: "ready", productSlug: "meridian-band", size: "P", quantity: 1, pricePenceSeen: 12000 };
const CUSTOM = {
  kind: "custom",
  configSnapshot: {
    shape: "band", thickness: 0.5, width: 0.5, twist: 0, melt: 0, bend: 0, asymmetry: 0.6,
    metal: "silver", stones: [], finish: "matte", ukSize: "P",
  },
  size: "P",
  quantity: 1,
  unitPricePence: 1, // wrong on purpose: the cart recomputes it, the server does not read it
};

let db: PrismaClient | null = null;

test.beforeAll(() => {
  try {
    process.loadEnvFile(".env");
  } catch {
    // The variables may already be set.
  }
  db = new PrismaClient();
});

test.afterAll(async () => {
  await db?.order.deleteMany({ where: { email: { endsWith: E2E_DOMAIN } } });
  await db?.$disconnect();
});

/** Puts lines in the cart before the page scripts run, once per tab (so a cleared cart stays cleared). */
async function seedCart(page: Page, lines: unknown[]) {
  await page.addInitScript(
    ([key, value]) => {
      if (window.sessionStorage.getItem("e2e-seeded")) return;
      window.sessionStorage.setItem("e2e-seeded", "1");
      window.localStorage.setItem(key as string, value as string);
    },
    [CART_KEY, JSON.stringify({ state: { lines }, version: 0 })],
  );
}

async function fillForm(page: Page, email: string, shipping: "standard" | "express" = "standard") {
  await page.locator("#co-name").fill("Anna Smith");
  await page.locator("#co-email").fill(email);
  await page.locator("#co-line1").fill("10 Downing Street");
  await page.locator("#co-line2").fill("Flat 2");
  await page.locator("#co-city").fill("London");
  await page.locator("#co-postcode").fill("sw1a 2aa");
  await page.locator(`#co-shipping-${shipping}`).check();
  await page.locator("#co-consent").check();
}

const fillCard = async (page: Page) => {
  await page.getByTestId("card-number").fill("4242424242424242");
  await page.getByTestId("card-holder").fill("Test User");
  await page.getByTestId("card-expiry").fill("1230");
  await page.getByTestId("card-cvc").fill("123");
};

const price = async (page: Page, testId: string) => Number(await page.getByTestId(testId).getAttribute("data-price"));

test("a ready ring and a custom ring: checkout, demo payment, order page, cart cleared", async ({ page }) => {
  test.setTimeout(240_000);
  await seedCart(page, [READY, CUSTOM]);
  await page.goto("/en/cart", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("cart-row")).toHaveCount(2);
  const itemsPence = await price(page, "summary-sum");
  expect(itemsPence).toBeGreaterThan(12000);

  await page.getByTestId("checkout").click();
  await expect(page).toHaveURL(/\/en\/checkout$/, { timeout: 60_000 });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Checkout");
  await expect(page.getByTestId("country")).toHaveText("United Kingdom");
  await fillForm(page, `flow${E2E_DOMAIN}`, "express");
  // Express is never free; the form shows items + £14.00.
  await expect(page.getByTestId("form-shipping")).toHaveAttribute("data-price", "1400");
  await expect(page.getByTestId("form-total")).toHaveAttribute("data-price", String(itemsPence + 1400));
  await page.getByTestId("continue-to-payment").click();

  await expect(page).toHaveURL(/\/en\/checkout\/payment$/, { timeout: 60_000 });
  await fillCard(page);
  await expect(page.getByTestId("demo-notice")).toHaveText("This is a demonstration. No payment is taken.");
  // The demo card form is there; the button stays off until the card is valid (fillCard filled it above).
  await expect(page.getByTestId("card-form").locator("input")).toHaveCount(4);
  await expect(page.getByTestId("payment-address")).toContainText("SW1A 2AA");
  await expect(page.getByTestId("confirm-payment")).toBeEnabled({ timeout: 30_000 });
  await expect(page.getByTestId("confirm-payment")).toHaveText("Confirm payment (simulation)");
  const total = itemsPence + 1400;
  await expect(page.getByTestId("pay-total")).toHaveAttribute("data-price", String(total));
  await expect(page.getByTestId("pay-vat")).toHaveAttribute("data-price", String(Math.round((total * 20) / 120)));

  await page.getByTestId("confirm-payment").click();
  await expect(page).toHaveURL(/\/en\/order\/[0-9A-HJKMNP-TV-Z]{12}$/, { timeout: 60_000 });

  const publicId = page.url().split("/").pop() ?? "";
  await expect(page.getByTestId("order-number")).toHaveAttribute("data-public-id", publicId);
  await expect(page.getByTestId("order-number")).toHaveText(`HS-${publicId.slice(0, 4)}-${publicId.slice(4, 8)}-${publicId.slice(8, 12)}`);
  await expect(page.getByTestId("order-total")).toHaveAttribute("data-price", String(total));
  await expect(page.getByTestId("order-shipping")).toHaveAttribute("data-price", "1400");
  await expect(page.getByTestId("order-status")).toHaveText("Order placed");
  await expect(page.getByTestId("order-status")).toHaveAttribute("data-status", "paid_simulated");
  await expect(page.getByTestId("order-item")).toHaveCount(2);
  await expect(page.getByTestId("order-item-config")).toContainText("Band, Silver, Matte");
  // The four steps are numbered 01-04 and the first one is current.
  await expect(page.getByTestId("order-steps").locator("li")).toHaveCount(4);
  await expect(page.getByTestId("order-steps")).toContainText("01");
  await expect(page.getByTestId("order-steps")).toContainText("04");
  await expect(page.getByTestId("step-placed")).toHaveAttribute("aria-current", "step");
  await expect(page.getByTestId("step-shipped")).toHaveAttribute("data-state", "todo");
  // No e-mail and no address on the page that anyone with the link can open.
  const text = await page.locator("main").innerText();
  expect(text).not.toContain(`flow${E2E_DOMAIN}`);
  expect(text).not.toContain("Downing");

  // The cart was cleared (header counter, storage and the cart page), and so was the draft.
  await expect(page.getByTestId("cart-count")).toHaveAttribute("data-count", "0");
  await page.goto("/en/cart", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("cart-empty")).toBeVisible();

  // The server wrote exactly one order, with the server's total and the demo status.
  const orders = await db?.order.findMany({ where: { email: `flow${E2E_DOMAIN}` }, include: { items: true } });
  expect(orders).toHaveLength(1);
  expect(orders?.[0]).toMatchObject({ publicId, status: "paid_simulated", totalPence: total, shippingMethod: "express", postcode: "SW1A 2AA", country: "United Kingdom" });
  expect(orders?.[0]?.items).toHaveLength(2);
  const customItem = orders?.[0]?.items.find((item) => item.productId === null);
  expect(customItem?.unitPricePence).toBeGreaterThan(1); // the "price" of 1 penny in the cart was ignored
});

test("a double click on the confirm button makes one order", async ({ page }) => {
  test.setTimeout(240_000);
  await seedCart(page, [READY]);
  await page.goto("/en/checkout", { waitUntil: "domcontentloaded" });
  await fillForm(page, `double${E2E_DOMAIN}`);
  await page.getByTestId("continue-to-payment").click();
  await expect(page).toHaveURL(/\/en\/checkout\/payment$/, { timeout: 60_000 });
  await fillCard(page);
  await expect(page.getByTestId("confirm-payment")).toBeEnabled({ timeout: 30_000 });

  await page.getByTestId("confirm-payment").dblclick();
  await expect(page).toHaveURL(/\/en\/order\/[0-9A-HJKMNP-TV-Z]{12}$/, { timeout: 60_000 });
  await expect(page.getByTestId("order-total")).toHaveAttribute("data-price", "12600"); // £120 + £6 standard
  // Wait a little: a second request, if there were one, would have finished by now.
  await page.waitForTimeout(1500);
  expect(await db?.order.count({ where: { email: `double${E2E_DOMAIN}` } })).toBe(1);
});

test("a stale price in the cart does not change the total; the buyer must accept the new one", async ({ page }) => {
  test.setTimeout(240_000);
  // The cart claims the ring costs one penny. The database says £120.00.
  await seedCart(page, [{ ...READY, pricePenceSeen: 1 }]);
  await page.goto("/en/checkout", { waitUntil: "domcontentloaded" });
  await fillForm(page, `stale${E2E_DOMAIN}`);
  await page.getByTestId("continue-to-payment").click();
  await expect(page).toHaveURL(/\/en\/checkout\/payment$/, { timeout: 60_000 });
  await fillCard(page);

  await expect(page.getByTestId("prices-changed")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("prices-changed")).toContainText("£126.00");
  await expect(page.getByTestId("confirm-payment")).toBeDisabled();
  await expect(page.getByTestId("pay-total")).toHaveAttribute("data-price", "12600");

  await page.getByTestId("accept-new-total").click();
  await expect(page.getByTestId("confirm-payment")).toBeEnabled();
  await page.getByTestId("confirm-payment").click();
  await expect(page).toHaveURL(/\/en\/order\//, { timeout: 60_000 });
  await expect(page.getByTestId("order-total")).toHaveAttribute("data-price", "12600");
  const order = await db?.order.findFirst({ where: { email: `stale${E2E_DOMAIN}` }, include: { items: true } });
  expect(order?.totalPence).toBe(12600);
  expect(order?.items[0]?.unitPricePence).toBe(12000);
});

test("the form shows clear errors under the fields, and fixes them as you type", async ({ page }) => {
  await seedCart(page, [READY]);
  await page.goto("/en/checkout", { waitUntil: "domcontentloaded" });
  await page.getByTestId("continue-to-payment").click();
  await expect(page).toHaveURL(/\/en\/checkout$/);
  await expect(page.getByTestId("form-error-summary")).toContainText("fields need your attention");
  await expect(page.locator("#co-name-description")).toHaveText("This field is required.");
  await expect(page.locator("#co-name")).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("#co-consent-error")).toHaveText("You need to agree to continue.");
  await expect(page.locator("#co-name")).toBeFocused(); // the first wrong field gets the focus

  await page.locator("#co-email").fill("not-an-email");
  await page.locator("#co-postcode").fill("12345");
  await expect(page.locator("#co-email-description")).toContainText("valid email");
  await expect(page.locator("#co-postcode-description")).toContainText("valid UK postcode");
  await page.locator("#co-postcode").fill("EC1A 1BB");
  await expect(page.locator("#co-postcode")).not.toHaveAttribute("aria-invalid", "true");
  // The consent text links to the policies.
  await expect(page.getByRole("link", { name: "returns policy" })).toHaveAttribute("href", "/en/returns");
  await expect(page.getByRole("link", { name: "privacy policy" })).toHaveAttribute("href", "/en/privacy");
});

test("free standard delivery from £250 is shown in the form", async ({ page }) => {
  await seedCart(page, [{ ...READY, quantity: 3, pricePenceSeen: 12000 }]); // £360
  await page.goto("/en/checkout", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("price-standard")).toHaveAttribute("data-price", "0");
  await expect(page.getByTestId("price-standard")).toHaveText("Free");
  await expect(page.getByTestId("price-express")).toHaveAttribute("data-price", "1400");
  await expect(page.getByTestId("form-shipping")).toHaveAttribute("data-price", "0");
});

test("empty cart and a payment page without details lead back, not to an error", async ({ page }) => {
  await page.goto("/en/checkout", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("checkout-empty")).toBeVisible();
  await page.goto("/en/checkout/payment", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("payment-empty")).toBeVisible();

  const filled = await page.context().newPage();
  await seedCart(filled, [READY]);
  await filled.goto("/en/checkout/payment", { waitUntil: "domcontentloaded" });
  await expect(filled.getByTestId("payment-no-draft")).toBeVisible();
  await filled.close();
});

test("an unknown or malformed order id is the same 404, in both languages", async ({ page }) => {
  const bodies: string[] = [];
  for (const path of ["/en/order/ZZZZZZZZZZZZ", "/en/order/demo-order", "/en/order/0000000000000", "/en/order/abc%20def"]) {
    const response = await page.goto(path, { waitUntil: "domcontentloaded" });
    expect(response?.status(), path).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
    bodies.push(await page.locator("main").innerText());
  }
  expect(new Set(bodies).size).toBe(1); // nothing tells "no such order" from "bad id"
  const ru = await page.goto("/ru/order/ZZZZZZZZZZZZ", { waitUntil: "domcontentloaded" });
  expect(ru?.status()).toBe(404);
});

test("the Russian checkout works from the cart to the order page", async ({ page }) => {
  test.setTimeout(240_000);
  await seedCart(page, [READY]);
  await page.goto("/ru/cart", { waitUntil: "domcontentloaded" });
  await page.getByTestId("checkout").click();
  await expect(page).toHaveURL(/\/ru\/checkout$/, { timeout: 60_000 });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Оформление заказа");

  await page.getByTestId("continue-to-payment").click();
  await expect(page.locator("#co-name-description")).toHaveText("Заполните это поле.");
  await expect(page.locator("#co-consent-error")).toHaveText("Чтобы продолжить, нужно согласиться с условиями.");

  await page.locator("#co-name").fill("Анна Петрова");
  await page.locator("#co-email").fill(`ru${E2E_DOMAIN}`);
  await page.locator("#co-line1").fill("10 Downing Street");
  await page.locator("#co-city").fill("London");
  await page.locator("#co-postcode").fill("SW1A 2AA");
  await page.locator("#co-consent").check();
  await page.getByTestId("continue-to-payment").click();

  await expect(page).toHaveURL(/\/ru\/checkout\/payment$/, { timeout: 60_000 });
  await fillCard(page);
  await expect(page.getByTestId("demo-notice")).toHaveText("Это демонстрация. Деньги не списываются.");
  await expect(page.getByTestId("confirm-payment")).toHaveText("Подтвердить оплату (имитация)");
  await expect(page.getByTestId("confirm-payment")).toBeEnabled({ timeout: 30_000 });
  await page.getByTestId("confirm-payment").click();

  await expect(page).toHaveURL(/\/ru\/order\//, { timeout: 60_000 });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ваш заказ");
  await expect(page.getByTestId("order-status")).toHaveText("Заказ оформлен");
  await expect(page.getByTestId("order-item")).toContainText("Меридиан");
  await expect(page.getByTestId("order-shipping-method")).toContainText("Стандартная, 3–5 рабочих дней");
});

test("a cancelled order and an unknown status are shown calmly", async ({ page }) => {
  const created = await db?.order.create({
    data: { publicId: "7E57C4NCE001", email: `cancel${E2E_DOMAIN}`, name: "Test", status: "cancelled", totalPence: 12600, subtotalPence: 12000, shippingPence: 600 },
  });
  expect(created).toBeTruthy();
  await page.goto("/en/order/7E57C4NCE001", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("order-status")).toHaveText("Cancelled");
  await expect(page.getByTestId("order-cancelled")).toBeVisible();

  await db?.order.update({ where: { publicId: "7E57C4NCE001" }, data: { status: "lost_in_space" } });
  await page.goto("/en/order/7E57C4NCE001", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("order-status")).toHaveText("Status unavailable");
});

test("checkout, payment and order pages do not download the 3D code", async ({ page }) => {
  test.setTimeout(240_000);
  const hits: string[] = [];
  const pending: Promise<void>[] = [];
  const listener = (response: Response) => {
    if (!response.url().includes(".js")) return;
    pending.push(
      response.text().then((text) => {
        if (text.includes("WebGLRenderer")) hits.push(response.url());
      }, () => undefined),
    );
  };
  await db?.order.upsert({
    where: { publicId: "3D0000000001" },
    update: {},
    create: { publicId: "3D0000000001", email: `three${E2E_DOMAIN}`, name: "Test", totalPence: 12600, subtotalPence: 12000, shippingPence: 600 },
  });
  await seedCart(page, [READY]);
  page.on("response", listener);
  for (const path of ["/en/checkout", "/en/checkout/payment", "/en/order/3D0000000001"]) {
    await page.goto(path, { waitUntil: "networkidle" });
  }
  await Promise.all(pending);
  page.off("response", listener);
  expect(hits).toEqual([]);
  await expect(page.locator("canvas")).toHaveCount(0);
});

test("security headers are sent, and the order page is kept out of search engines", async ({ page }) => {
  await db?.order.upsert({
    where: { publicId: "HEADERS00001" },
    update: {},
    create: { publicId: "HEADERS00001", email: `headers${E2E_DOMAIN}`, name: "Test", totalPence: 12600, subtotalPence: 12000, shippingPence: 600 },
  });
  const response = await page.goto("/en/order/HEADERS00001", { waitUntil: "domcontentloaded" });
  const headers = response?.headers() ?? {};
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("the checkout fits a phone with no horizontal scroll", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await seedCart(page, [READY]);
  for (const path of ["/en/checkout", "/ru/checkout"]) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await expect(page.locator("#co-name")).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});

test("the card form: errors on a bad card, the button stays off until the card is valid", async ({ page }) => {
  test.setTimeout(240_000);
  await seedCart(page, [READY]);
  await page.goto("/en/checkout", { waitUntil: "domcontentloaded" });
  await fillForm(page, `card${E2E_DOMAIN}`);
  await page.getByTestId("continue-to-payment").click();
  await expect(page).toHaveURL(/\/en\/checkout\/payment$/, { timeout: 60_000 });

  // Prices are ready, but the empty card keeps the button off.
  await expect(page.getByTestId("pay-total")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("confirm-payment")).toBeDisabled();

  // A number with a wrong last digit, a past date and a short code: three clear errors.
  await page.getByTestId("card-number").fill("4242424242424243");
  await page.getByTestId("card-number").blur();
  await expect(page.getByTestId("card-form")).toContainText("Enter a valid card number.");
  await page.getByTestId("card-expiry").fill("0120");
  await page.getByTestId("card-expiry").blur();
  await expect(page.getByTestId("card-form")).toContainText("This card has expired.");
  await page.getByTestId("card-cvc").fill("12");
  await page.getByTestId("card-cvc").blur();
  await expect(page.getByTestId("card-form")).toContainText("Enter the 3 or 4 digit security code.");
  await expect(page.getByTestId("confirm-payment")).toBeDisabled();

  // The number is grouped as you type, and fixing the fields turns the button on.
  await page.getByTestId("card-number").fill("4242424242424242");
  await expect(page.getByTestId("card-number")).toHaveValue("4242 4242 4242 4242");
  await page.getByTestId("card-holder").fill("Test User");
  await page.getByTestId("card-expiry").fill("1230");
  await expect(page.getByTestId("card-expiry")).toHaveValue("12/30");
  await page.getByTestId("card-cvc").fill("123");
  await expect(page.getByTestId("confirm-payment")).toBeEnabled();

  // The card never reaches the order: nothing in the saved order holds a card number.
  await page.getByTestId("confirm-payment").click();
  await expect(page).toHaveURL(/\/en\/order\//, { timeout: 60_000 });
  const order = await db?.order.findFirst({ where: { email: `card${E2E_DOMAIN}` } });
  expect(JSON.stringify(order)).not.toContain("4242");
});
