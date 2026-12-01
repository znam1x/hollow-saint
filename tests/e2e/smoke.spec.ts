import { expect, test } from "@playwright/test";
import en from "../../src/i18n/messages/en.json";
import ru from "../../src/i18n/messages/ru.json";

test("root redirects to /en", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/en$/);
});

test("/en opens in English with header, CTA and sections", async ({ page }) => {
  const response = await page.goto("/en");
  expect(response?.status()).toBe(200);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(en.pages.home.hero.title);

  const header = page.locator("header");
  await expect(header.getByRole("link", { name: "HOLLOW SAINT" })).toBeVisible();
  const cta = header.getByRole("link", { name: en.header.cta });
  await expect(cta).toBeVisible();
  await expect(cta).toHaveAttribute("href", "/en/constructor");

  // The hero ring picture is decorative (empty alt), and each featured tile shows a ring.
  await expect(page.locator('img[src*="hero-ring"]')).toHaveCount(1);
  await expect(page.locator('main img[src*="thumbs"]')).toHaveCount(4);
  await expect(page.getByRole("heading", { name: en.pages.home.process.title })).toBeVisible();
  await expect(page.getByRole("heading", { name: en.pages.home.featured.title })).toBeVisible();
});

test("/ru opens in Russian", async ({ page }) => {
  const response = await page.goto("/ru");
  expect(response?.status()).toBe(200);
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(ru.pages.home.hero.title);
  await expect(page.locator("header").getByRole("link", { name: ru.header.cta })).toBeVisible();
});

test("language switcher keeps the current page", async ({ page }) => {
  await page.goto("/en/catalog");
  await page.getByTestId("lang-ru").click();
  await expect(page).toHaveURL(/\/ru\/catalog$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(ru.catalog.title);
  await page.getByTestId("lang-en").click();
  await expect(page).toHaveURL(/\/en\/catalog$/);
});

test("mobile menu opens, navigates and switches language", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/en");
  await expect(page.locator("header").getByRole("link", { name: en.header.cta })).toBeHidden();

  await page.getByRole("button", { name: en.header.menuOpen }).click();
  // Scoped to the menu: the hero ("View catalog") and the footer have catalog links too.
  await expect(page.locator("#mobile-menu").getByRole("link", { name: en.nav.catalog })).toBeVisible();
  await expect(page.locator("header").getByRole("link", { name: en.header.cta })).toBeVisible();

  await page.getByTestId("mobile-lang-ru").click();
  await expect(page).toHaveURL(/\/ru$/);
});

test("unknown page shows the styled 404 in both languages", async ({ page }) => {
  const enResponse = await page.goto("/en/does-not-exist");
  expect(enResponse?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(en.notFound.title);
  await expect(page.locator("header").getByRole("link", { name: "HOLLOW SAINT" })).toBeVisible();

  const ruResponse = await page.goto("/ru/does-not-exist");
  expect(ruResponse?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(ru.notFound.title);
});

for (const width of [375, 768, 1280, 1440]) {
  for (const locale of ["en", "ru"]) {
    test(`no horizontal scroll at ${width}px on /${locale}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/${locale}`);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
}

// Every public page (and the admin, which redirects to the login page) responds 200 with one h1.
const pagePaths = [
  "catalog",
  "product/meridian-band",
  "cart",
  "checkout",
  // An unknown order id is a 404 (see stage6.spec.ts).
  "about",
  "shipping",
  "returns",
  "privacy",
  "admin",
];

for (const locale of ["en", "ru"]) {
  for (const path of pagePaths) {
    test(`/${locale}/${path} responds 200`, async ({ page }) => {
      const response = await page.goto(`/${locale}/${path}`);
      expect(response?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    });
  }
}
