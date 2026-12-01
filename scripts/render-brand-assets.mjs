// Renders the brand images from the brand mark (src/app/icon.svg): the social card, the Apple touch
// icon and favicon.ico. Run it with `npm run brand-assets` after changing the mark.
// It uses Playwright's Chromium, which the project already has for the e2e tests.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const mark = readFileSync("src/app/icon.svg", "utf8");
const markUri = `data:image/svg+xml;base64,${Buffer.from(mark).toString("base64")}`;

const socialCard = `<!doctype html><html><body style="margin:0;width:1200px;height:630px;background:#0b0f12;position:relative;overflow:hidden;font-family:'Segoe UI',Arial,sans-serif">
  <div style="position:absolute;inset:48px;border:1px solid #222a30"></div>
  <div style="position:absolute;left:96px;top:96px;width:2px;height:0"></div>
  <img src="${markUri}" width="96" height="96" style="position:absolute;left:96px;top:96px"/>
  <div style="position:absolute;left:96px;bottom:150px;color:#e8eaec;font-size:76px;letter-spacing:22px;font-weight:600">HOLLOW SAINT</div>
  <div style="position:absolute;left:96px;bottom:96px;color:#8b949b;font-family:Georgia,serif;font-size:34px">Rings, made to order</div>
  <div style="position:absolute;left:96px;bottom:84px;width:96px;height:3px;background:#7a1220"></div>
</body></html>`;

const square = (size) =>
  `<!doctype html><html><body style="margin:0;width:${size}px;height:${size}px;background:#0b0f12"><img src="${markUri}" width="${size}" height="${size}" style="display:block"/></body></html>`;

const browser = await chromium.launch();
try {
  const shot = async (html, width, height) => {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.setContent(html);
    const png = await page.screenshot({ type: "png", clip: { x: 0, y: 0, width, height } });
    await page.close();
    return png;
  };

  mkdirSync("public", { recursive: true });
  writeFileSync("public/og.png", await shot(socialCard, 1200, 630));
  writeFileSync("src/app/apple-icon.png", await shot(square(180), 180, 180));

  // favicon.ico: an ICO container that holds one 32x32 PNG.
  const png32 = await shot(square(32), 32, 32);
  const header = Buffer.alloc(22);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(1, 4); // one image
  header.writeUInt8(32, 6); // width
  header.writeUInt8(32, 7); // height
  header.writeUInt16LE(1, 10); // colour planes
  header.writeUInt16LE(32, 12); // bits per pixel
  header.writeUInt32LE(png32.length, 14); // image size
  header.writeUInt32LE(22, 18); // image offset
  writeFileSync("src/app/favicon.ico", Buffer.concat([header, png32]));
  console.log("public/og.png, src/app/apple-icon.png, src/app/favicon.ico written");
} finally {
  await browser.close();
}
