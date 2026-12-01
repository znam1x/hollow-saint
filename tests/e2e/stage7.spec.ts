import { PrismaClient } from "@prisma/client";
import { expect, test, type Page } from "@playwright/test";

// Needs the dev/seeded database and the same .env as the server (ADMIN_PASSWORD).
// The 5-failures lockout is NOT driven here: all browsers share one limiter bucket, so it would
// lock the other tests out. It is covered by the unit tests.

// Its own domain: stage6 deletes every "@e2e.test" order when it starts and ends, which in a parallel run
// could remove the orders seeded here in the middle of a test.
const E2E_DOMAIN = "@admin-e2e.test";
const ID_PAID = "7E57C4NCEA01";
const ID_SHIPPED = "7E57C4NCEA02";

let db: PrismaClient | null = null;
let password = "";

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  try {
    process.loadEnvFile(".env");
  } catch {
    // The variables may already be set.
  }
  password = process.env.ADMIN_PASSWORD ?? "";
  db = new PrismaClient();
  await db.order.deleteMany({ where: { email: { endsWith: E2E_DOMAIN } } });
  const base = {
    name: "Admin Test",
    subtotalPence: 12000,
    shippingPence: 0,
    shippingMethod: "standard",
    totalPence: 12000,
    addressLine1: "1 Test Street",
    city: "London",
    postcode: "N1 1AA",
    country: "United Kingdom",
  };
  await db.order.create({
    data: {
      ...base,
      publicId: ID_PAID,
      idempotencyKey: `e2e-${ID_PAID}`,
      email: `paid${E2E_DOMAIN}`,
      status: "paid_simulated",
      items: {
        create: [
          {
            nameEn: null,
            nameRu: null,
            size: "P",
            quantity: 1,
            unitPricePence: 12000,
            configSnapshot: JSON.stringify({
              shape: "band", thickness: 0.5, width: 0.5, twist: 0, melt: 0, bend: 0, asymmetry: 0.6,
              metal: "silver", stones: [], finish: "matte", ukSize: "P", engraving: "HS",
            }),
          },
        ],
      },
    },
  });
  await db.order.create({
    data: { ...base, publicId: ID_SHIPPED, idempotencyKey: `e2e-${ID_SHIPPED}`, email: `shipped${E2E_DOMAIN}`, status: "shipped" },
  });
});

test.afterAll(async () => {
  await db?.order.deleteMany({ where: { email: { endsWith: E2E_DOMAIN } } });
  await db?.$disconnect();
});

async function login(page: Page, locale = "en") {
  await page.goto(`/${locale}/admin/login`, { waitUntil: "domcontentloaded" });
  await page.getByLabel(locale === "ru" ? "Пароль" : "Password").fill(password);
  await page.getByTestId("admin-login-submit").click();
  await expect(page).toHaveURL(new RegExp(`/${locale}/admin/orders`));
}

test("without a cookie /admin and /admin/orders lead to the login page", async ({ page }) => {
  for (const url of ["/en/admin", "/en/admin/orders", `/en/admin/orders/${ID_PAID}`]) {
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/en\/admin\/login/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // No order data on the login page.
    await expect(page.getByText(`paid${E2E_DOMAIN}`)).toHaveCount(0);
  }
});

test("a forged cookie is not accepted", async ({ page, context }) => {
  await context.addCookies([{ name: "hs_admin", value: "eyJleHAiOjk5OTk5OTk5OTk5OTl9.AAAA", url: page.url() === "about:blank" ? (test.info().project.use.baseURL ?? "http://localhost:3000") : page.url() }]);
  await page.goto("/en/admin/orders", { waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL(/\/en\/admin\/login/);
});

test("the login page is noindex and has a labelled password field", async ({ page }) => {
  const response = await page.goto("/en/admin/login", { waitUntil: "domcontentloaded" });
  expect(response?.headers()["x-robots-tag"]).toContain("noindex");
  const field = page.getByLabel("Password");
  await expect(field).toHaveAttribute("autocomplete", "current-password");
  await expect(field).toHaveAttribute("type", "password");
});

test("a wrong password shows a message that does not reveal anything", async ({ page }) => {
  await page.goto("/en/admin/login", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Password").fill("definitely-not-the-password");
  await page.getByTestId("admin-login-submit").click();
  await expect(page.getByText("Incorrect password.").first()).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/login/);
});

test("the right password opens the list; filter, search and an order page work", async ({ page }) => {
  await login(page);
  await expect(page.getByTestId("admin-orders-table")).toBeVisible();
  await expect(page.getByRole("table")).toBeVisible();
  await expect(page.locator("caption")).toHaveCount(1);
  await expect(page.getByRole("columnheader")).toHaveCount(5);

  // Status filter (the URL carries it).
  await page.getByLabel("Status", { exact: true }).selectOption("shipped");
  await page.getByTestId("admin-filter-apply").click();
  await expect(page).toHaveURL(/status=shipped/);
  await expect(page.getByText(`shipped${E2E_DOMAIN}`)).toBeVisible();
  await expect(page.getByText(`paid${E2E_DOMAIN}`)).toHaveCount(0);

  // Search by email prefix; "contains" does not match.
  await page.goto(`/en/admin/orders?q=paid`, { waitUntil: "domcontentloaded" });
  await expect(page.getByText(`paid${E2E_DOMAIN}`)).toBeVisible();
  await page.goto(`/en/admin/orders?q=e2e.test`, { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("admin-orders-empty")).toBeVisible();

  // A broken query string never breaks the page.
  await page.goto(`/en/admin/orders?status=hax&page=-5&q=%25%25`, { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("admin-orders-count")).toBeVisible();

  // Open an order from the list.
  await page.goto(`/en/admin/orders?q=paid`, { waitUntil: "domcontentloaded" });
  await page.getByRole("link", { name: /Open order/ }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/orders/${ID_PAID}`));
  await expect(page.getByTestId("admin-order-config")).toContainText("HS");
  await expect(page.getByTestId("admin-order-status")).toHaveAttribute("data-status", "paid_simulated");
});

test("an allowed status change is saved and shows in the history", async ({ page }) => {
  await login(page);
  await page.goto(`/en/admin/orders/${ID_PAID}`, { waitUntil: "domcontentloaded" });
  // Only the allowed next statuses are offered.
  const values = await page.locator("#admin-new-status option").evaluateAll((nodes) => nodes.map((n) => (n as HTMLOptionElement).value));
  expect(values).toEqual(["processing", "cancelled"]);
  await page.locator("#admin-new-status").selectOption("processing");
  await page.getByTestId("admin-status-submit").click();
  await expect(page.getByTestId("admin-status-message")).toHaveText("Status updated.");
  await expect(page.getByTestId("admin-order-status")).toHaveAttribute("data-status", "processing");
  await expect(page.getByTestId("admin-order-event")).toHaveCount(1);
});

test("a forbidden transition sent by hand is rejected by the server", async ({ page }) => {
  await login(page);
  await page.goto(`/en/admin/orders/${ID_PAID}`, { waitUntil: "domcontentloaded" });
  // The order is "processing" now; "pending" is not allowed. Add the option the page never offers.
  await page.locator("#admin-new-status").evaluate((select) => {
    const option = document.createElement("option");
    option.value = "pending";
    option.textContent = "pending";
    select.appendChild(option);
  });
  await page.locator("#admin-new-status").selectOption("pending");
  await page.getByTestId("admin-status-submit").click();
  await expect(page.getByTestId("admin-status-message")).toHaveText("This change is not allowed.");
  await expect(page.getByTestId("admin-order-status")).toHaveAttribute("data-status", "processing");
  await expect(page.getByTestId("admin-order-event")).toHaveCount(1);
});

test("a final order offers no change", async ({ page }) => {
  await db?.order.update({ where: { publicId: ID_SHIPPED }, data: { status: "delivered" } });
  await login(page);
  await page.goto(`/en/admin/orders/${ID_SHIPPED}`, { waitUntil: "domcontentloaded" });
  await expect(page.locator("#admin-new-status")).toHaveCount(0);
});

test("an unknown or malformed order id gives 404 for the admin", async ({ page }) => {
  await login(page);
  for (const id of ["7E57C4NCEZZ9", "nope"]) {
    const response = await page.goto(`/en/admin/orders/${id}`, { waitUntil: "domcontentloaded" });
    expect(response?.status()).toBe(404);
  }
});

test("sign out removes the session", async ({ page, context }) => {
  await login(page);
  await page.getByTestId("admin-logout").click();
  await expect(page).toHaveURL(/\/en\/admin\/login/);
  expect((await context.cookies()).find((c) => c.name === "hs_admin")).toBeUndefined();
  await page.goto("/en/admin/orders", { waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL(/\/en\/admin\/login/);
});

test("the Russian version works", async ({ page }) => {
  await page.goto("/ru/admin/orders", { waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL(/\/ru\/admin\/login/);
  await page.getByLabel("Пароль").fill("definitely-not-the-password");
  await page.getByTestId("admin-login-submit").click();
  await expect(page.getByText("Неверный пароль.").first()).toBeVisible();
  await login(page, "ru");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Заказы");
  await page.goto(`/ru/admin/orders/${ID_PAID}`, { waitUntil: "domcontentloaded" });
  await expect(page.getByText("История статусов")).toBeVisible();
});

test("public pages have no link to the admin area", async ({ page }) => {
  for (const url of ["/en", "/ru", "/en/catalog", "/en/cart", "/en/about"]) {
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await expect(page.locator('a[href*="/admin"]')).toHaveCount(0);
  }
});
