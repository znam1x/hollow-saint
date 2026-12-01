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

## Pages

`/[locale]` home · `/catalog` · `/product/<slug>` · `/constructor` · `/cart` · `/checkout` ·
`/order/<id>` · `/about` · `/shipping` · `/returns` · `/privacy` · `/admin` (password).
Locales: `en` (default) and `ru`; the prefix is always in the URL.
`/styleguide` exists only in development and answers 404 in production.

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

---

Setup, commands and deployment notes: [docs/SETUP.md](docs/SETUP.md) and [DEPLOY.md](DEPLOY.md).
