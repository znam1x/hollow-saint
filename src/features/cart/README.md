# Catalog, product page and cart (stage 5)

## Security note

**Prices in the cart are for display only.** The browser can change anything in localStorage, so in
stage 6 the server will recompute every price (ready rings from the database, custom rings with
`calculatePrice`) before an order is created. Nothing in the cart is trusted by the server.
Every input is checked with Zod: `searchParams` of the catalog (`catalog/filters.ts`), the saved
cart (`cart/storage.ts`), the `?c=` link (`constructor/link.ts`), the slugs of `/api/cart/prices`.

## Cart (`src/features/cart/`)

- `schema.ts` – two line types. Ready ring: `{ kind: "ready", productSlug, size, quantity, pricePenceSeen }`.
  Custom ring: `{ kind: "custom", configSnapshot (full RingConfig), size, quantity, unitPricePence }`.
  Limits: 20 lines, 5 pieces per line (`CART_LIMITS`).
- `logic.ts` – pure functions (add and merge, quantity, remove, totals, VAT, changed prices). Tested.
- `storage.ts` – `parseStoredCart(raw)`: never throws. A broken value gives an empty cart, a bad line is
  dropped, a custom line gets its size and price recomputed from its config.
- `store.ts` – zustand + `persist`, localStorage key `hollow-saint-cart`. `skipHydration` is on, so the
  server markup and the first browser render are the same (empty); `CartCounter` in the header reads
  localStorage once.
- `CartCounter.tsx` – header badge: the real number of pieces; an empty round badge at 0.
- `/api/cart/prices?slugs=a,b` – current database prices of ready rings. The cart page shows a warning
  when a price changed and marks a ring that is no longer in the database as unavailable (left out of totals).

The same ready ring in the same size is one line (quantity adds up to 5). Two identical custom rings merge too.
The `pricePenceSeen` field is an addition to the task's line description: it is what lets the cart notice a changed price.

## Catalog and product page (`src/features/catalog/`)

- `/[locale]/catalog` is a server component (Prisma). Filters are a plain GET form (works without JS):
  symmetric/asymmetric (from the config's shape), metal, price range in whole pounds, sort by price.
  Filtering happens in memory after the query, because shape and metal live inside the `config` JSON:
  no Prisma schema change was needed.
- `/[locale]/product/[slug]`: unknown slug gives the styled 404. The 3D view is `RingScene` (dynamic, `ssr:false`),
  fed from the product's config through the constructor store (the visitor's own ring is restored on leaving).
  The thumbnail is the poster until the first frame.
- The catalog and the cart do not load three.js (the e2e test checks the downloaded scripts).

## Thumbnails

`npm run thumbs` (manual, never during the build). Start the site first (`npm run build && npm run start`, or `npm run dev`).
The script opens `/en/product/<slug>?thumb=1` in Chromium with software WebGL, waits for the scene
(`data-ready="true"`), and saves a screenshot of the square scene on the dark background to `public/thumbs/<slug>.png`.
Set `THUMBS_BASE_URL` if the site is not on port 3000. If WebGL does not start, nothing is written and the
catalog keeps the framed placeholder ("Photo coming soon").
