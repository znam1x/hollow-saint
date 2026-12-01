import { expect, test, type Page } from "@playwright/test";

async function open(page: Page, path = "/en/constructor") {
  await page.goto(path);
  await expect(page.getByTestId("viewport").locator("canvas")).toBeVisible({ timeout: 45_000 });
}

const price = (page: Page) => page.getByTestId("price");

test("matte + cabochon + engraving + size O: the price is right, the link restores the ring, the image saves", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await open(page);
  await expect(price(page)).toHaveAttribute("data-price", "12000");

  await page.getByTestId("finish-matte").check({ force: true });
  await expect(price(page)).toHaveAttribute("data-price", "14000");

  await page.getByTestId("add-stone").click();
  await expect(price(page)).toHaveAttribute("data-price", "20000");
  await page.getByTestId("stone-cut-0-cabochon").click();
  await expect(page.getByTestId("stone-cut-0-cabochon")).toHaveAttribute("aria-checked", "true");
  await expect(price(page)).toHaveAttribute("data-price", "21000");

  await page.getByTestId("engraving-input").fill("ANNA");
  await expect(price(page)).toHaveAttribute("data-price", "23500");
  await expect(page.getByTestId("engraving-counter")).toContainText("4");

  await page.getByTestId("uk-size").selectOption("O");
  // The size does not change the price; the VAT part is 1/6 of the total.
  await expect(price(page)).toHaveAttribute("data-price", "23500");
  await expect(page.getByTestId("price-vat")).toHaveAttribute("data-vat", "3917");

  // Wait for the address bar to follow the config, then copy the link.
  await expect.poll(() => new URL(page.url()).searchParams.get("c")).not.toBeNull();
  await page.getByTestId("copy-link").click();
  await expect(page.getByTestId("share-status")).not.toBeEmpty();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toContain("/en/constructor?c=");

  const second = await context.newPage();
  await open(second, link);
  await expect(price(second)).toHaveAttribute("data-price", "23500");
  await expect(second.getByTestId("finish-matte")).toBeChecked();
  await expect(second.getByTestId("engraving-input")).toHaveValue("ANNA");
  await expect(second.getByTestId("uk-size")).toHaveValue("O");
  await expect(second.getByTestId("stone-cut-0-cabochon")).toHaveAttribute("aria-checked", "true");
  await second.close();

  const download = page.waitForEvent("download");
  await page.getByTestId("save-image").click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("hollow-saint-band-silver.png");
});

test("a broken link shows a message and the default ring", async ({ page }) => {
  await open(page, "/en/constructor?c=%25%25not-a-config");
  await expect(page.getByTestId("link-invalid")).toBeVisible();
  await expect(price(page)).toHaveAttribute("data-price", "12000");
  await expect(page.getByTestId("viewport")).toHaveAttribute("data-shape", "band");
});

test("a link that is too long is ignored", async ({ page }) => {
  await open(page, `/en/constructor?c=${"a".repeat(2001)}`);
  await expect(page.getByTestId("link-invalid")).toBeVisible();
  await expect(price(page)).toHaveAttribute("data-price", "12000");
});

test("engraving rejects emoji and more than 15 characters, with a described error", async ({ page }) => {
  await open(page);
  const input = page.getByTestId("engraving-input");
  await input.fill("love 😀");
  await expect(page.getByTestId("engraving-error")).toBeVisible();
  await expect(input).toHaveAttribute("aria-invalid", "true");
  const described = (await input.getAttribute("aria-describedby")) ?? "";
  expect(described.split(" ").length).toBeGreaterThanOrEqual(3);
  await expect(price(page)).toHaveAttribute("data-price", "12000");

  await input.fill("1234567890123456");
  await expect(page.getByTestId("engraving-error")).toBeVisible();
  await expect(page.getByTestId("engraving-counter")).toContainText("16");

  await input.fill("Anna-Maria");
  await expect(page.getByTestId("engraving-error")).toHaveCount(0);
  await expect(price(page)).toHaveAttribute("data-price", "14500");
});

test("at 375 px the panel is an accordion with the first section open", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await open(page);
  await expect(page.getByTestId("section-shape-body")).toBeVisible();
  await expect(page.getByTestId("section-metal-body")).toBeHidden();
  await expect(page.getByTestId("section-engraving-body")).toBeHidden();
  const viewportBox = await page.getByTestId("viewport").boundingBox();
  expect(viewportBox?.height ?? 0).toBeLessThanOrEqual(800 * 0.62);

  await page.getByTestId("section-metal-toggle").click();
  await expect(page.getByTestId("section-metal-body")).toBeVisible();
  await expect(page.getByTestId("section-metal-toggle")).toHaveAttribute("aria-expanded", "true");
  await page.getByTestId("section-metal-toggle").click();
  await expect(page.getByTestId("section-metal-body")).toBeHidden();
});

test("/ru/constructor works with Cyrillic engraving", async ({ page }) => {
  await open(page, "/ru/constructor");
  await page.getByTestId("finish-patina").check({ force: true });
  await expect(price(page)).toHaveAttribute("data-price", "15000");
  await page.getByTestId("engraving-input").fill("Анна");
  await expect(price(page)).toHaveAttribute("data-price", "17500");
  await expect(page.getByTestId("engraving-counter")).toContainText("4");
  await expect(page.getByTestId("engraving-error")).toHaveCount(0);
});

test("signet and ribbon are gone", async ({ page }) => {
  await open(page);
  await expect(page.getByTestId("shape-signet")).toHaveCount(0);
  await expect(page.getByTestId("shape-ribbon")).toHaveCount(0);
  await expect(page.locator('[data-testid^="shape-"]')).toHaveCount(8);
});
