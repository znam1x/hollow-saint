import { expect, test } from "@playwright/test";
import en from "../../src/i18n/messages/en.json";
import ru from "../../src/i18n/messages/ru.json";

for (const [locale, dict] of [
  ["en", en],
  ["ru", ru],
] as const) {
  test(`/${locale}/constructor shows the canvas and the panel without console errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    page.on("pageerror", (error) => errors.push(error.message));

    const response = await page.goto(`/${locale}/constructor`);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(dict.configurator.title);
    await expect(page.getByTestId("panel")).toBeVisible();
    await expect(page.getByTestId("viewport").locator("canvas")).toBeVisible({ timeout: 45_000 });
    expect(errors).toEqual([]);
  });
}

test("changing shape and metal updates the viewport; stones are counted", async ({ page }) => {
  await page.goto("/en/constructor");
  const viewport = page.getByTestId("viewport");
  await expect(viewport.locator("canvas")).toBeVisible({ timeout: 45_000 });
  await expect(viewport).toHaveAttribute("data-shape", "band");
  await expect(viewport).toHaveAttribute("data-stone-count", "0");

  await page.getByTestId("shape-molten").check({ force: true });
  await page.getByTestId("metal-rose_gold").check({ force: true });
  await page.getByTestId("add-stone").click();
  await page.getByTestId("stone-type-0").selectOption("garnet");

  await expect(viewport).toHaveAttribute("data-shape", "molten");
  await expect(viewport).toHaveAttribute("data-metal", "rose_gold");
  await expect(viewport).toHaveAttribute("data-stone-count", "1");
  await expect(page.getByTestId("description")).toHaveText("Ring: molten shape, rose gold, 1 stone");

  await page.getByTestId("reset").click();
  await expect(viewport).toHaveAttribute("data-shape", "band");
  await expect(viewport).toHaveAttribute("data-bend", "0");
  await expect(viewport).toHaveAttribute("data-stone-count", "0");
});

test("all 8 shapes can be selected", async ({ page }) => {
  await page.goto("/en/constructor");
  const viewport = page.getByTestId("viewport");
  await expect(viewport.locator("canvas")).toBeVisible({ timeout: 45_000 });
  const shapes = ["band", "facet", "hammer", "barrel", "offset", "cluster", "crown", "molten"];
  await expect(page.locator('[data-testid^="shape-"]')).toHaveCount(shapes.length);
  for (const shape of shapes) {
    await page.getByTestId(`shape-${shape}`).check({ force: true });
    await expect(viewport).toHaveAttribute("data-shape", shape);
  }
});

test("barrel with bend 0.6 and two stones", async ({ page }) => {
  await page.goto("/en/constructor");
  const viewport = page.getByTestId("viewport");
  await expect(viewport.locator("canvas")).toBeVisible({ timeout: 45_000 });
  await expect(viewport).toHaveAttribute("data-bend", "0");

  await page.getByTestId("shape-barrel").check({ force: true });
  await page.getByTestId("slider-bend").fill("0.6");
  await page.getByTestId("add-stone").click();
  await page.getByTestId("add-stone").click();

  await expect(viewport).toHaveAttribute("data-shape", "barrel");
  await expect(viewport).toHaveAttribute("data-stone-count", "2");
  await expect(viewport).toHaveAttribute("data-bend", "0.6");
  await expect(viewport.locator("canvas")).toBeVisible();
});

test("crown with 3 stones keeps them after switching to cluster", async ({ page }) => {
  await page.goto("/en/constructor");
  const viewport = page.getByTestId("viewport");
  await expect(viewport.locator("canvas")).toBeVisible({ timeout: 45_000 });

  await page.getByTestId("shape-crown").check({ force: true });
  for (let i = 0; i < 3; i++) await page.getByTestId("add-stone").click();
  await expect(viewport).toHaveAttribute("data-stone-count", "3");

  await page.getByTestId("shape-cluster").check({ force: true });
  await expect(viewport).toHaveAttribute("data-shape", "cluster");
  await expect(viewport).toHaveAttribute("data-stone-count", "3");

  await page.getByTestId("stone-remove-1").click();
  await expect(viewport).toHaveAttribute("data-stone-count", "2");
});

test("the editor stops at 6 stones", async ({ page }) => {
  await page.goto("/en/constructor");
  for (let i = 0; i < 6; i++) await page.getByTestId("add-stone").click();
  await expect(page.getByTestId("viewport")).toHaveAttribute("data-stone-count", "6");
  await expect(page.getByTestId("add-stone")).toBeDisabled();
});

test("a slider changes its value", async ({ page }) => {
  await page.goto("/en/constructor");
  const slider = page.getByTestId("slider-melt");
  await slider.focus();
  await slider.press("End");
  await expect(slider).toHaveValue("1");
  await expect(slider).toHaveAttribute("aria-valuetext", "100 percent");
});

test("molten shows the twist slider, other shapes do not", async ({ page }) => {
  await page.goto("/en/constructor");
  const viewport = page.getByTestId("viewport");
  await expect(viewport.locator("canvas")).toBeVisible({ timeout: 45_000 });
  await expect(page.getByTestId("slider-twist")).toHaveCount(0);

  await page.getByTestId("shape-molten").check({ force: true });
  await expect(viewport).toHaveAttribute("data-shape", "molten");
  await expect(page.getByTestId("slider-twist")).toBeVisible();
  await expect(page.getByTestId("slider-asymmetry")).toBeVisible();
  await expect(page.getByTestId("shape-signet")).toHaveCount(0);
  await expect(page.getByTestId("shape-ribbon")).toHaveCount(0);
  await page.getByTestId("slider-twist").fill("1");
  await page.getByTestId("slider-melt").fill("1");
  await page.getByTestId("slider-bend").fill("0.6");
  await page.getByTestId("add-stone").click();
  await expect(viewport).toHaveAttribute("data-stone-count", "1");
  await expect(viewport.locator("canvas")).toBeVisible();
});

test("cluster with asymmetry 1 sets data-asymmetry", async ({ page }) => {
  await page.goto("/en/constructor");
  const viewport = page.getByTestId("viewport");
  await expect(viewport.locator("canvas")).toBeVisible({ timeout: 45_000 });

  await page.getByTestId("shape-cluster").check({ force: true });
  await expect(viewport).toHaveAttribute("data-shape", "cluster");
  await expect(page.getByTestId("slider-twist")).toHaveCount(0);
  await page.getByTestId("slider-asymmetry").fill("1");
  await expect(viewport).toHaveAttribute("data-asymmetry", "1");
});

test("hammer hides the asymmetry slider", async ({ page }) => {
  await page.goto("/en/constructor");
  const viewport = page.getByTestId("viewport");
  await expect(viewport.locator("canvas")).toBeVisible({ timeout: 45_000 });

  await page.getByTestId("shape-hammer").check({ force: true });
  await expect(viewport).toHaveAttribute("data-shape", "hammer");
  await expect(page.getByTestId("slider-asymmetry")).toHaveCount(0);

  await page.getByTestId("shape-molten").check({ force: true });
  await expect(page.getByTestId("slider-asymmetry")).toBeVisible();
});

test("molten at melt 0 renders without console errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("/en/constructor");
  const viewport = page.getByTestId("viewport");
  await expect(viewport.locator("canvas")).toBeVisible({ timeout: 45_000 });

  await page.getByTestId("shape-molten").check({ force: true });
  await expect(viewport).toHaveAttribute("data-shape", "molten");
  await expect(page.getByTestId("slider-melt")).toHaveValue("0");
  await expect(viewport.locator("canvas")).toBeVisible();
  expect(errors).toEqual([]);
});

test("molten works on the Russian page", async ({ page }) => {
  await page.goto("/ru/constructor");
  const viewport = page.getByTestId("viewport");
  await expect(viewport.locator("canvas")).toBeVisible({ timeout: 45_000 });
  await page.getByTestId("shape-molten").check({ force: true });
  await expect(viewport).toHaveAttribute("data-shape", "molten");
  await expect(page.getByTestId("slider-twist")).toBeVisible();
});