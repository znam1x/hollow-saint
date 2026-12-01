// Renders the ring of the home page hero into public/hero-ring.png (transparent background).
//
//   1. start the site:        npm run build && npm run start   (or npm run dev)
//   2. render the picture:    npm run hero
//
// It opens the constructor with the hero ring (shape cluster, silver, thickness 0, width 52, melt 100,
// bend 87, asymmetry 45) in Chromium with software WebGL, turns the turntable off, makes the page
// transparent and saves the canvas. `?bare=1` removes the floor shadow. Run by hand, never during the build.
//
// Settings (environment variables): HERO_BASE_URL (default http://localhost:3000).
import { writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const baseUrl = (process.env.HERO_BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const out = path.join(process.cwd(), "public", "hero-ring.png");

const config = {
  shape: "cluster",
  thickness: 0,
  width: 0.52,
  twist: 0,
  melt: 1,
  bend: 0.87,
  asymmetry: 0.45,
  metal: "silver",
  stones: [],
  finish: "polished",
  ukSize: "M",
};

async function main(): Promise<void> {
  const encoded = Buffer.from(JSON.stringify(config)).toString("base64url");
  const browser = await chromium.launch({
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1100 }, deviceScaleFactor: 1 });
    await page.goto(`${baseUrl}/en/constructor?c=${encoded}&bare=1`, { waitUntil: "domcontentloaded" });
    const canvas = page.locator("canvas").first();
    await canvas.waitFor({ state: "visible", timeout: 60_000 });
    // Stop the turntable if it is on, so the picture is the same every time.
    const turntable = page.getByRole("button", { name: /turntable|вращение/i });
    if ((await turntable.count()) > 0 && (await turntable.first().getAttribute("aria-pressed")) === "true") {
      await turntable.first().click();
    }
    await page.waitForTimeout(2500);
    await page.addStyleTag({ content: "html, body, body * { background: transparent !important; box-shadow: none !important; } button, a, output, [role=status] { visibility: hidden !important; }" });
    await page.waitForTimeout(300);
    const png = await canvas.screenshot({ type: "png", omitBackground: true });
    writeFileSync(out, png);
    console.log(`ok      ${out}`);
  } finally {
    await browser.close();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
