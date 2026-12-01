import { expect, test, type Page } from "@playwright/test";

// These tests need the seeded database (npm run db:seed): 8 rings, 4 symmetric and 4 asymmetric.
const SYMMETRIC = ["band", "facet", "hammer", "barrel"];

const count = (page: Page) => page.getByTestId("cart-count");

async function openProduct(page: Page, path = "/en/product/meridian-band") {
  await page.goto(path);
  await expect(page.getByTestId("product-viewport").locator("canvas")).toBeVisible({ timeout: 45_000 });
}

test("the catalog lists the rings, cheapest first, with prices and links", async ({ page }) => {
  await page.goto("/en/catalog");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Catalog");
  const cards = page.getByTestId("product-card");
  await expect(cards).toHaveCount(8);
  const prices = await page.getByTestId("card-price").evaluateAll((nodes) => nodes.map((node) => Number(node.getAttribute("data-price"))));
  expect(prices).toEqual([...prices].sort((a, b) => a - b));
  await expect(page.getByTestId("catalog-create")).toHaveAttribute("href", "/en/constructor");
  // There is no WebGL canvas in the catalog.
  await expect(page.locator("canvas")).toHaveCount(0);
});

test("the catalog and the cart never download the 3D code, the product page does", async ({ page }) => {
  test.setTimeout(240_000); // software WebGL on a busy machine is slow
  const withThree = async (path: string): Promise<string[]> => {
    const hits: string[] = [];
    const pending: Promise<void>[] = [];
    const listener = (response: import("@playwright/test").Response) => {
      if (!response.url().endsWith(".js") && !response.url().includes(".js?")) return;
      pending.push(
        response.text().then((text) => {
          if (text.includes("WebGLRenderer")) hits.push(response.url());
        }, () => undefined),
      );
    };
    page.on("response", listener);
    await page.goto(path, { waitUntil: "networkidle" });
    await Promise.all(pending);
    page.off("response", listener);
    return hits;
  };
  expect(await withThree("/en/catalog")).toEqual([]);
  expect(await withThree("/en/cart")).toEqual([]);
  await page.goto("/en/product/meridian-band", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("product-viewport").locator("canvas")).toBeVisible({ timeout: 120_000 });
});

test("the symmetric filter changes the list, the sort reverses it, a bad query does not crash", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/en/catalog");
  await page.locator("#f-type").selectOption("symmetric");
  await page.getByTestId("filters-apply").click();
  await expect(page).toHaveURL(/type=symmetric/);
  await expect(page.getByTestId("catalog-count")).toHaveAttribute("data-count", "4");
  const shapes = await page.getByTestId("product-card").evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-shape")));
  for (const shape of shapes) expect(SYMMETRIC).toContain(shape);

  await page.locator("#f-type").selectOption("asymmetric");
  await page.locator("#f-sort").selectOption("price_desc");
  await page.getByTestId("filters-apply").click();
  await expect(page).toHaveURL(/type=asymmetric.*sort=price_desc/);
  await expect(page.getByTestId("catalog-count")).toHaveAttribute("data-count", "4");
  const prices = await page.getByTestId("card-price").evaluateAll((nodes) => nodes.map((node) => Number(node.getAttribute("data-price"))));
  expect(prices).toEqual([...prices].sort((a, b) => b - a));

  await page.waitForLoadState("load");
  const response = await page.goto("/en/catalog?type=<script>&min=abc&max=-1&sort=zzz&metal=gold", { waitUntil: "domcontentloaded" });
  expect(response?.status()).toBe(200);
  await expect(page.getByTestId("catalog-count")).toHaveAttribute("data-count", "8");

  await page.goto("/en/catalog?min=900");
  await expect(page.getByTestId("catalog-empty")).toBeVisible();
});

test("product page, add to cart, header counter, quantity, remove", async ({ page }) => {
  await page.goto("/en/catalog");
  await page.getByTestId("product-card").first().getByRole("link").click();
  await expect(page).toHaveURL(/\/en\/product\/meridian-band$/, { timeout: 30_000 });
  await expect(page.getByTestId("product-name")).toHaveText("Meridian Band");
  await expect(page.getByTestId("product-price")).toHaveAttribute("data-price", "12000");
  await expect(page.getByTestId("product-viewport").locator("canvas")).toBeVisible({ timeout: 45_000 });
  await expect(count(page)).toHaveAttribute("data-count", "0");

  await page.getByTestId("add-to-cart").click();
  await expect(page.getByTestId("add-status")).toHaveAttribute("data-status", "added");
  await expect(count(page)).toHaveAttribute("data-count", "1");

  await page.getByTestId("cart-link").click();
  await expect(page).toHaveURL(/\/en\/cart$/);
  await expect(page.getByTestId("cart-row")).toHaveCount(1);
  await expect(page.getByTestId("summary-total")).toHaveAttribute("data-price", "12000");

  await page.getByTestId("row-quantity-increase").click();
  await expect(count(page)).toHaveAttribute("data-count", "2");
  await expect(page.getByTestId("row-total")).toHaveAttribute("data-price", "24000");
  await expect(page.getByTestId("summary-vat")).toHaveAttribute("data-price", "4000");
  // Stage 6: the checkout button is now a real link (it was a disabled "Coming soon" button in stage 5).
  await expect(page.getByTestId("checkout")).toHaveAttribute("href", "/en/checkout");

  await page.getByTestId("row-remove").click();
  await expect(page.getByTestId("cart-empty")).toBeVisible();
  await expect(count(page)).toHaveAttribute("data-count", "0");
});

test("the cart survives a reload and a corrupt storage does not crash the site", async ({ page }) => {
  await openProduct(page);
  await page.getByTestId("product-size").selectOption("O");
  await page.getByTestId("add-to-cart").click();
  await expect(count(page)).toHaveAttribute("data-count", "1");

  await page.goto("/en/cart");
  await expect(page.getByTestId("cart-row")).toHaveCount(1);
  await expect(page.getByTestId("cart-row")).toContainText("UK size O");
  await page.reload();
  await expect(page.getByTestId("cart-row")).toHaveCount(1);
  await expect(count(page)).toHaveAttribute("data-count", "1");

  await page.evaluate(() => window.localStorage.setItem("hollow-saint-cart", "{{{ not json"));
  await page.reload();
  await expect(page.getByTestId("cart-empty")).toBeVisible();
  await expect(count(page)).toHaveAttribute("data-count", "0");
});

test("limits: 5 pieces per ring are announced in clear text", async ({ page }) => {
  await openProduct(page);
  for (let i = 0; i < 4; i++) await page.getByTestId("product-quantity-increase").click();
  await expect(page.getByTestId("product-quantity")).toHaveText("5");
  await expect(page.getByTestId("product-quantity-increase")).toBeDisabled();
  await page.getByTestId("add-to-cart").click();
  await expect(count(page)).toHaveAttribute("data-count", "5");
  await page.getByTestId("add-to-cart").click();
  await expect(page.getByTestId("add-status")).toHaveAttribute("data-status", "max_quantity");
  await expect(page.getByTestId("add-status")).toContainText("up to 5");
  await expect(count(page)).toHaveAttribute("data-count", "5");
});

test("a ring from the constructor goes to the cart as a custom line", async ({ page }) => {
  await page.goto("/en/constructor");
  await expect(page.getByTestId("viewport").locator("canvas")).toBeVisible({ timeout: 45_000 });
  await page.getByTestId("finish-matte").check({ force: true });
  await page.getByTestId("uk-size").selectOption("P");
  await expect(page.getByTestId("price")).toHaveAttribute("data-price", "14000");
  await page.getByTestId("add-custom").click();
  await expect(page.getByTestId("add-status")).toHaveAttribute("data-status", "added");
  await expect(count(page)).toHaveAttribute("data-count", "1");

  await page.goto("/en/cart");
  const row = page.getByTestId("cart-row");
  await expect(row).toHaveCount(1);
  await expect(row).toHaveAttribute("data-kind", "custom");
  await expect(row).toContainText("UK size P");
  await expect(page.getByTestId("row-total")).toHaveAttribute("data-price", "14000");
  await page.reload();
  await expect(page.getByTestId("row-total")).toHaveAttribute("data-price", "14000");
});

test("the customise link opens the constructor with this ring", async ({ page }) => {
  await openProduct(page, "/en/product/prism-facet");
  await page.getByTestId("customise").click();
  await expect(page).toHaveURL(/\/en\/constructor\?c=/);
  await expect(page.getByTestId("viewport")).toHaveAttribute("data-shape", "facet");
  await expect(page.getByTestId("viewport")).toHaveAttribute("data-metal", "white_gold");
  await expect(page.getByTestId("viewport")).toHaveAttribute("data-stone-count", "1");
});

test("an unknown ring gives the styled 404", async ({ page }) => {
  const response = await page.goto("/en/product/no-such-ring");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
  const bad = await page.goto("/en/product/Bad%20Slug!");
  expect(bad?.status()).toBe(404);
});

test("the Russian catalog, product and cart work", async ({ page }) => {
  await page.goto("/ru/catalog");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Каталог");
  await expect(page.getByTestId("product-card")).toHaveCount(8);
  await page.getByTestId("product-card").first().getByRole("link").click();
  await expect(page).toHaveURL(/\/ru\/product\//, { timeout: 30_000 });
  await expect(page.getByTestId("product-name")).toHaveText("Кольцо «Меридиан»");
  await page.getByTestId("add-to-cart").click();
  await page.getByTestId("cart-link").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Корзина");
  await expect(page.getByTestId("cart-row")).toContainText("Меридиан");
  await expect(page.getByTestId("checkout")).toHaveAttribute("href", "/ru/checkout");
  await expect(page.getByTestId("checkout")).toContainText("К оформлению");
});

test("the catalog fits a phone and has no horizontal scroll", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/en/catalog");
  await expect(page.getByTestId("product-card").first()).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
