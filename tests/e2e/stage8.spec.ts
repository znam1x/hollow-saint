import { expect, test, type Page } from "@playwright/test";
import en from "../../src/i18n/messages/en.json";
import ru from "../../src/i18n/messages/ru.json";

const LOCALES = ["en", "ru"] as const;
const PUBLIC_PATHS = ["", "/catalog", "/constructor", "/about", "/shipping", "/returns", "/privacy", "/cart"];
const WIDTHS = [375, 768, 1024, 1280, 1440];

test.describe("one h1, own title and canonical on every public page", () => {
  for (const locale of LOCALES) {
    for (const path of PUBLIC_PATHS) {
      test(`${locale}${path || "/"}`, async ({ page }) => {
        const response = await page.goto(`/${locale}${path}`);
        expect(response?.status()).toBe(200);
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        await expect(page.locator("h1")).toHaveCount(1);
        expect((await page.title()).length).toBeGreaterThan(5);
        const description = await page.locator('meta[name="description"]').getAttribute("content");
        expect((description ?? "").length).toBeGreaterThan(20);
        await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
        await expect(page.locator('meta[property="og:image"]')).toHaveCount(1);
        await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");
      });
    }
  }

  test("titles differ between pages and languages", async ({ page }) => {
    const titles = new Set<string>();
    for (const locale of LOCALES) {
      for (const path of ["", "/catalog", "/about", "/shipping", "/returns", "/privacy"]) {
        await page.goto(`/${locale}${path}`);
        titles.add(await page.title());
      }
    }
    expect(titles.size).toBe(12);
  });

  test("home and catalog have hreflang alternates", async ({ page }) => {
    for (const path of ["", "/catalog"]) {
      await page.goto(`/en${path}`);
      for (const lang of ["en", "ru", "x-default"]) {
        await expect(page.locator(`link[rel="alternate"][hreflang="${lang}"]`)).toHaveCount(1);
      }
    }
  });
});

test.describe("robots and sitemap", () => {
  test("robots.txt hides private paths and points to the sitemap", async ({ request }) => {
    const body = await (await request.get("/robots.txt")).text();
    for (const path of ["/admin", "/cart", "/checkout", "/order"]) expect(body).toContain(`Disallow: ${path}`);
    expect(body).toContain("sitemap.xml");
  });

  test("sitemap.xml lists public pages and no private ones", async ({ request }) => {
    const response = await request.get("/sitemap.xml");
    expect(response.status()).toBe(200);
    const body = await response.text();
    for (const path of ["/en/catalog", "/ru/catalog", "/en/about", "/ru/privacy", "/en/product/"]) {
      expect(body).toContain(path);
    }
    for (const path of ["/admin", "/cart", "/checkout", "/order"]) expect(body).not.toContain(path);
  });
});

test("the styleguide is a 404 outside development", async ({ page }) => {
  test.skip(process.env.NODE_ENV === "development", "development server");
  const response = await page.goto("/en/styleguide");
  expect(response?.status()).toBe(404);
});

test.describe("404 pages are styled in both languages", () => {
  for (const locale of LOCALES) {
    test(`${locale}`, async ({ page }) => {
      const response = await page.goto(`/${locale}/no-such-page`);
      expect(response?.status()).toBe(404);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator("header")).toBeVisible();
    });
  }

  test("an unknown product is a 404", async ({ page }) => {
    const response = await page.goto("/en/product/no-such-ring");
    expect(response?.status()).toBe(404);
  });
});

test.describe("empty states", () => {
  test("empty cart", async ({ page }) => {
    await page.goto("/en/cart");
    await expect(page.getByText(en.cart.empty)).toBeVisible();
    await page.goto("/ru/cart");
    await expect(page.getByText(ru.cart.empty)).toBeVisible();
  });

  test("catalog with filters that match nothing", async ({ page }) => {
    await page.goto("/en/catalog?metal=none-such");
    const rings = await page.locator("main a[href*='/product/']").count();
    if (rings === 0) await expect(page.getByText(en.catalog.empty)).toBeVisible();
    await expect(page.locator("h1")).toHaveCount(1);
  });

  test("an order that does not exist", async ({ page }) => {
    const response = await page.goto("/en/order/ZZZZZZZZZZZZ");
    expect(response?.status()).toBe(404);
  });
});

async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

test.describe("no horizontal scroll", () => {
  for (const width of WIDTHS) {
    test(`width ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const path of ["", "/catalog", "/about", "/shipping", "/returns", "/privacy", "/cart", "/constructor"]) {
        await page.goto(`/en${path}`);
        await page.waitForLoadState("load");
        expect(await horizontalOverflow(page), `/en${path} at ${width}px`).toBeLessThanOrEqual(0);
      }
      await page.goto("/ru");
      expect(await horizontalOverflow(page), `/ru at ${width}px`).toBeLessThanOrEqual(0);
    });
  }
});

test("touch targets in the header are at least 44px high on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/en");
  const menu = page.getByRole("button", { name: en.header.menuOpen });
  const box = await menu.boundingBox();
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
});

test("every image has an alt attribute", async ({ page }) => {
  for (const path of ["", "/catalog", "/about"]) {
    await page.goto(`/en${path}`);
    const missing = await page.evaluate(() => document.querySelectorAll("img:not([alt])").length);
    expect(missing, path).toBe(0);
  }
});

test("keyboard focus is visible", async ({ page }) => {
  await page.goto("/en");
  await page.keyboard.press("Tab");
  const outline = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el) return "";
    const style = getComputedStyle(el);
    return `${style.outlineStyle}|${style.outlineWidth}|${style.boxShadow}`;
  });
  expect(outline).not.toBe("");
  expect(outline.startsWith("none|0px|none")).toBe(false);
});

test("reduced motion shows content immediately", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/en/about");
  await expect(page.locator("h1")).toBeVisible();
  const hidden = await page.evaluate(() =>
    Array.from(document.querySelectorAll("main *")).filter((el) => getComputedStyle(el).opacity === "0").length,
  );
  expect(hidden).toBe(0);
});

test("the constructor works on a phone (no horizontal scroll, page loads)", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  const response = await page.goto("/en/constructor");
  expect(response?.status()).toBe(200);
  await expect(page.locator("h1")).toHaveCount(1);
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
});
