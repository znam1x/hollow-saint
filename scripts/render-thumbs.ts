// Renders a thumbnail of every ready-made ring into public/thumbs/<slug>.png.
//
//   1. start the site:        npm run build && npm run start   (or npm run dev)
//   2. render the pictures:   npm run thumbs
//
// It is run by hand, never during the build. It opens /en/product/<slug>?thumb=1 in Chromium with
// software WebGL (SwiftShader), waits until the scene says it is ready and saves a screenshot of
// the square scene (dark background). If WebGL does not start on your machine, nothing is written
// for that ring and the catalog keeps showing the framed placeholder.
//
// Settings (environment variables): THUMBS_BASE_URL (default http://localhost:3000).
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { chromium } from "@playwright/test";

const baseUrl = (process.env.THUMBS_BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const outDir = path.join(process.cwd(), "public", "thumbs");
const READY_TIMEOUT_MS = 45_000;
const SETTLE_MS = 600;

async function main(): Promise<void> {
  const prisma = new PrismaClient();
  let slugs: string[];
  try {
    slugs = (await prisma.product.findMany({ select: { slug: true }, orderBy: { slug: "asc" } })).map((row) => row.slug);
  } finally {
    await prisma.$disconnect();
  }
  if (slugs.length === 0) {
    console.error("No products in the database. Run: npm run db:seed");
    process.exit(1);
  }

  mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  });
  let failed = 0;
  try {
    const page = await browser.newPage({ viewport: { width: 900, height: 900 }, deviceScaleFactor: 1 });
    for (const slug of slugs) {
      const url = `${baseUrl}/en/product/${slug}?thumb=1`;
      try {
        await page.goto(url, { waitUntil: "domcontentloaded" });
        const viewport = page.getByTestId("product-viewport");
        await viewport.waitFor({ state: "visible", timeout: READY_TIMEOUT_MS });
        await page.locator('[data-testid="product-viewport"][data-ready="true"]').waitFor({ timeout: READY_TIMEOUT_MS });
        await page.waitForTimeout(SETTLE_MS);
        const png = await viewport.screenshot({ type: "png" });
        writeFileSync(path.join(outDir, `${slug}.png`), png);
        console.log(`ok      ${slug}`);
      } catch (error) {
        failed += 1;
        const message = error instanceof Error ? error.message.split("\n")[0] : String(error);
        console.error(`FAILED  ${slug}: ${message}`);
      }
    }
  } finally {
    await browser.close();
  }
  if (failed > 0) {
    console.error(`${failed} of ${slugs.length} thumbnails failed. Is the site running at ${baseUrl}? Does your browser support WebGL?`);
    process.exit(1);
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
