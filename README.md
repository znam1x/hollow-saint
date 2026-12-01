# HOLLOW SAINT

A portfolio project: the site of a fictional British jewellery brand that makes rings to order.
Dark high-fashion look, a 3D ring constructor (the visitor shapes a ring and sees the price), a catalog
of ready-made rings, a cart, a checkout, an order page and a small admin area.

> **This is a demo.** The company, the prices and the contact addresses are invented.
> **Payment is simulated**: no card data is asked for, no money moves, no email is sent.
> **The admin area is for the portfolio**: one shared password, no user accounts.
> Do not put real personal data into the forms.

## Screenshots

| | |
|---|---|
| ![Shape, metal and finish](docs/screenshots/01.jpg)<br>**Shape, metal and finish** | ![Form sliders](docs/screenshots/02.jpg)<br>**Form sliders** |
| ![Catalog](docs/screenshots/03.jpg)<br>**Catalog** | ![Product page](docs/screenshots/04.jpg)<br>**Product page** |

## Stack

Next.js 15 (App Router) · React 19 · TypeScript (strict) · Tailwind CSS 4 · next-intl 4 (en, ru) ·
Prisma 6 + SQLite · Zod 4 · three.js with React Three Fiber and drei (only on the constructor) ·
zustand · framer-motion (only inside the `Reveal` wrapper) · Vitest · Playwright.

## Quick start (Windows PowerShell, in this folder)

```powershell
node -v                      # 22 or newer
npm install
Copy-Item .env.example .env  # then edit the values
npx prisma migrate dev
npm run db:seed
npx playwright install chromium
npm run dev                  # http://localhost:3000 -> /en
```

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run start` | Production server (after `build`) |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest unit and integration tests (about 3-5 minutes: the geometry tests are heavy) |
| `npm run test:e2e` | Playwright end-to-end tests (starts its own server) |
| `npm run db:migrate` | Prisma migrations (`-- --name something` to name one) |
| `npm run db:seed` | Seeds the ready-made rings; safe to run repeatedly |
| `npm run thumbs` | Renders the catalog thumbnails into `public/thumbs` |
| `npm run brand-assets` | Renders `public/og.png`, `src/app/apple-icon.png` and `src/app/favicon.ico` from `src/app/icon.svg` |

## Environment variables (`.env`, see `.env.example`)

| Variable | Meaning |
| --- | --- |
| `DATABASE_URL` | SQLite file, relative to `prisma/` (`file:./dev.db`) |
| `ADMIN_PASSWORD` | Admin password, at least 8 characters |
| `SESSION_SECRET` | Signs the admin cookie, at least 32 characters |
| `NEXT_PUBLIC_SITE_URL` | Public origin used for canonical links, the sitemap and Open Graph. Default `https://hollowsaint.example` |

## Folder structure

```
src/app/                 routes: [locale]/ pages, api/, robots.ts, sitemap.ts, global-error.tsx, icons
src/components/ui/       design system (Container, Heading, Text, Button styles, Input, Link, Reveal, ...)
src/components/layout/   header, footer, mobile menu, language switcher, legal page template
src/features/constructor 3D constructor (see its README)
src/features/cart        cart store and storage
src/features/catalog     catalog loading and filters
src/features/checkout    request schemas, price quote, order creation
src/features/orders      order page data and statuses
src/features/admin       admin session, rate limit, order service
src/i18n/                routing and dictionaries (messages/en.json, messages/ru.json)
src/lib/                 constants (single source of truth), money, env, logger, db, seo
prisma/                  schema, migrations, seed
scripts/                 thumbnails and brand assets
tests/unit, tests/e2e    Vitest and Playwright
```

All texts live only in `src/i18n/messages/en.json` and `ru.json` (the keys must match).
All limits, enums and prices live in `src/lib/constants.ts`.

## How to add a product (ready-made ring)

1. Open `prisma/seed.ts` and add an entry with a unique `slug`, names, descriptions, a price in
   pence (VAT included) and a valid ring `config` (it is checked by the same schema as the constructor).
2. Run `npm run db:seed`, then `npm run thumbs` to make its thumbnail.
3. The product appears in the catalog, the product page and `sitemap.xml` by itself.

## How to add a constructor shape

See "How to add a shape" in [`src/features/constructor/README.md`](src/features/constructor/README.md).
In short: a shape definition in `geometry/shapes/`, an entry in the registry and in `RING_SHAPES`
(`src/lib/constants.ts`), two dictionary entries, and tests.

## Pages

`/[locale]` home · `/catalog` · `/product/<slug>` · `/constructor` · `/cart` · `/checkout` ·
`/order/<id>` · `/about` · `/shipping` · `/returns` · `/privacy` · `/admin` (password).
Locales: `en` (default) and `ru`; the prefix is always in the URL.
`/styleguide` exists only in development and answers 404 in production.

## SEO

Every public page has its own title and description in both languages (`generateMetadata`, texts from
the dictionaries), a canonical link, hreflang alternates, Open Graph and Twitter cards with one static
image (`public/og.png`). `robots.txt` and `sitemap.xml` are generated; `/admin`, `/cart`, `/checkout`
and `/order` are excluded from both.

## Accessibility: manual checklist

No automatic audit library is used. What was checked by hand or by script, and what still needs a person:

- [x] One `h1` per public page, in both languages (e2e test).
- [x] Text contrast at least 4.5:1: main text `#e8eaec` and muted text `#8b949b` on `#0b0f12` (about 6:1). The oxblood accent is never used for text.
- [x] The first Tab stop shows a visible focus style (e2e test); a full keyboard walk through every page was **not** done by hand.
- [x] Every `img` on home, catalog and about has an `alt` attribute (e2e test).
- [x] The header menu button is at least 44x44 px at 375 px (e2e test); buttons have `min-h-11`. Other controls were not measured one by one.
- [x] With `prefers-reduced-motion` the content of `/about` is fully visible at once (e2e test); `Reveal` and the page fade are switched off in CSS.
- [x] Lighthouse accessibility score is 100 on the four pages above.
- [x] `lang` is set on `<html>` for each locale.
- [ ] Screen reader pass (NVDA/VoiceOver) was **not** done.
- [ ] The 3D viewport is an image of a canvas: its controls (sliders, buttons) are accessible, the canvas itself is not.

## Browsers

Chromium (the Chrome and Edge engine) is tested by the end-to-end suite (124 tests). **Firefox and Safari
were not run**, and Edge was not opened as a separate program, so there are no recorded discrepancies for them.
Things to look at by hand there: `backdrop`/`min-h` sizing of the header at 768 px, the focus ring colour,
WebGL context creation in the constructor (the no-WebGL fallback is covered, a real Safari is not), and `100dvh` on iOS.

## Performance

Heavy 3D code (three, r3f, drei) is loaded only on `/constructor`, and even there it is a lazy chunk:
no route has it in its first-load JS (checked on the build manifest). First-load JS from `next build`:
about 167 kB for the text pages, 172 kB catalog, 203-204 kB cart and checkout, 210-211 kB constructor and product.

Lighthouse 13 (a temporary install outside the project, headless Chromium, production build,
Windows PC without a GPU), performance / accessibility / best practices / SEO:

| Page | Mobile perf | Desktop perf | A11y | Best practices |
| --- | --- | --- | --- | --- |
| /en | 67 | 66 | 100 | 100 |
| /en/catalog | 64 | 69 | 100 | 100 |
| /en/product/meridian-band | 47 | 64 | 100 | 100 |
| /en/constructor | 48 | 57 | 100 | 100 |

**The performance targets (mobile 90, desktop 95) were NOT reached in this measurement.** LCP is 1.0-1.3 s on
home and catalog (4.5 s on product and constructor, mobile). The score is dragged down by Total Blocking Time
(1.1-18 s), and most of it is a long task that Lighthouse reports as "Unattributable" (1.4 s desktop, 4.5 s
mobile on `/en`), not as page script; a text-only page (`/en/privacy`) shows the same pattern (5.6 s). Script
time that is attributed to our chunks is 0.3 s (desktop) to 2 s (mobile, 4x CPU slowdown). I could not
separate the cost of this PC from the cost of the page (the control run on an empty page failed), so treat
these numbers as a lower bound and re-measure on a normal machine or on the deployed site.
SEO scored 92 because the canonical link points to the default `NEXT_PUBLIC_SITE_URL`, not to
`localhost`; set the variable to the real origin before measuring.

## Known limitations

- **Demo payment.** The checkout creates an order with the status `paid_simulated`. No payment provider, no email.
- **Admin is basic.** One shared password, a signed cookie, an in-memory rate limit (5 failures per 15 minutes; it resets when the server restarts and is not shared between processes).
- **SQLite.** One file database; fine for a portfolio, not for several server instances.
- **Ring sizes.** The 3D inner diameter is the official UK diameter plus a constant 0.59 mm so that size M stays 17.3 mm as in the first stage (see the constructor README).
- **Engraving** is a simplified relief, not a real laser-engraving preview.
- **Safari and Firefox** were not run (only Chromium is installed for Playwright here). Check them by hand before a public launch.
- **Lighthouse targets were not met** on the measuring PC (see Performance); re-measure on the deployed site.
- **Screen reader** pass was not done.
- **Photos.** The Workshop block on `/about` has no photos by design.
