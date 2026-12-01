# Ring constructor

3D constructor (stages 3-4). The page is `/[locale]/constructor`.

## Layout

- `geometry/` – pure functions, no three.js. `buildRingGeometry(config, quality)`,
  `buildStoneGeometry`, `buildEngravingMesh`, `patinaColors`. Covered by Vitest.
- `materials.ts` – metal, stone and finish looks in one place.
- `store.ts` – zustand store; every change goes through the Zod schema.
- `pricing.ts` – `calculatePrice(config)` (pence, GBP, VAT included); pure.
- `link.ts` / `LinkSync.tsx` – the `?c=` share link.
- `captureRegistry.ts` – PNG screenshot (the panel never imports three).
- `scene/` – react-three-fiber scene (`RingScene` is loaded with `next/dynamic`, `ssr: false`).
- `ui/` – the panel: 01 Shape, 02 Form, 03 Metal, 04 Finish, 05 Stone, 06 Engraving, 07 UK size.
  Below 768 px the sections become an accordion (only 01 is open).

## The eight shapes

Symmetric: `band`, `facet`, `hammer`, `barrel`. Asymmetric: `offset`, `cluster`, `crown`, `molten`.
`signet` and `ribbon` were removed in stage 4; old configs and links are migrated by the Zod
schema: `signet` becomes `band`, `ribbon` becomes `offset` (see `LEGACY_SHAPE_MAP`).
The `twist` slider exists only for `molten` (it sways the bumps sideways and ripples the width).

## Finish

`polished`, `matte`, `patina`, all procedural (no textures). Matte: higher roughness, weaker
reflections. Patina: darker vertex colours, computed from geometry: recesses (below the local
ridge of the ring) and surfaces facing inward go darker, high edges stay bright.

## Stones

Cut `round` or `cabochon` per slot. Size 0.3..1 is 3..6 mm (`stoneDiameterMm`).

## Engraving (assumption: simplified)

Up to 15 characters: Latin and Cyrillic letters, digits, space, hyphen, apostrophe. It is placed
on the INNER side of the ring as a separate mesh. It is **raised relief** made of pixel boxes of a
built-in 5x7 bitmap font (0.08 mm high), not a cut-in groove; a real cut needs boolean geometry
operations. Cyrillic letters that look like Latin share glyphs; unknown characters show "?".
Pixel size is limited by 0.4 mm, by 60% of the inner circumference and by 80% of the inner face width.
If the pixel would be under 0.12 mm, nothing is built and the panel shows a "too narrow" note.
The reading direction (mirroring) has not been checked by eye.

## UK size (H..Z)

`UK_RING_INNER_DIAMETER_MM` in `src/lib/constants.ts`. The size sets the inner radius of every shape.
Source: the standard UK metric size scale (BS 6820 style, 1.25 mm of circumference per size,
used by UK jewellers); diameter = circumference / pi + a constant 0.589 mm so that **M = 17.3 mm**
as the task requires. The official M inner diameter is about 16.71 mm, so every size here is about
0.59 mm larger than the official scale. This is a known deviation, to be checked against
the official table before real production. The table was typed from memory of that scale and has NOT
been compared against the official document in this environment.

## Price (`pricing.ts`)

Pence, GBP, 20% VAT included. Base 120 GBP; asymmetric shape +40; metals silver 0, yellow/rose gold
+180, white gold +200, black rhodium +120; stones black/white/red 60, amethyst/citrine 50, garnet 60,
cabochon +10, each multiplied by (0.6 + 0.8 x size); matte +20, patina +30; engraving +25.
The total is clamped to 120..890 GBP. VAT is `vatPortion(total)`. The UI shows the price with `data-price`.
Prices in the cart are for display only: the server will recompute them in stage 6.

## Link `?c=`

base64url(JSON of the config), at most 2000 characters, validated by Zod. A broken or too-long link
shows the default ring and a message. `LinkSync` writes the current config back with
`history.replaceState`, so "Copy link" copies the current address. No personal data in it.

## PNG

"Save image" renders one frame on #0B0F12 and saves `hollow-saint-<shape>-<metal>.png`.
Hidden when WebGL is not available.

## Mobile

Viewport about 60svh on top, accordion panel, dpr [1, 1.5] on touch, low geometry while a slider
is dragged, the turntable is hidden and off on weak mobiles (hardwareConcurrency <= 4).

## Budgets (`geometry/budgets.ts`)

High quality: at most 30 000 vertices. Low quality (while dragging): at most 8 000 vertices.

## Wall floors and details

Wall of shapes with details is at least 1.4 mm including the deepest detail (molten/cluster 1.7, crown 1.6).
Dents are deterministic (hash scatter), bell-shaped, the deepest wins.

## How to add a shape

1. Add the name to `SYMMETRIC_SHAPES` or `ASYMMETRIC_SHAPES` in `src/lib/constants.ts`.
2. Add a `ShapeDefinition` in `geometry/shapes/` and register it in `geometry/shapes/index.ts`.
3. Add the name to `configurator.shapes` in `en.json` and `ru.json`.
4. Run `npm test`. 5. If you remove a shape, add it to `LEGACY_SHAPE_MAP`.

## Dev overlay

Loaded only when `NODE_ENV === "development"`. After `npm run build`, the text "draw calls" must not be in `.next/static`.
  
## Stage 8 checks  
- The page opens at 375 px without horizontal scroll and has one h1 (tests/e2e/stage8.spec.ts); the panel is an accordion there (stage4.spec.ts).  
- three, r3f and drei are not in the first-load JS of any route; the scene is a lazy chunk loaded by the constructor page.  
- Without WebGL the page shows the fallback from WebGlBoundary instead of the canvas (hasWebGl.ts); a real phone without WebGL was not available, so this is covered by the code path only.  
- The dev overlay is loaded only when NODE_ENV is development.  
