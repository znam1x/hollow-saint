# Deploying Hollow Saint

Hollow Saint is a Next.js 15 app with a Prisma + **SQLite** database (orders, order status history, the product
catalogue). SQLite is a single file, so the host must give the process a **persistent disk**. Serverless or
ephemeral-filesystem hosts (Vercel, Netlify, Render free web services) would lose all orders on every deploy.
Moving to PostgreSQL is possible (change `provider` in `prisma/schema.prisma`, recreate the migrations) but is a
separate piece of work.

```mermaid
flowchart LR
    B[Browser] -->|HTTPS| P[Reverse proxy / platform TLS]
    P --> N[Next.js server: App Router, next-intl en/ru]
    N --> C[3D constructor, catalogue, cart, checkout]
    N --> A[/en|ru/admin: signed-cookie session, rate limit/]
    C --> D[(SQLite file on /data volume, via Prisma)]
    A --> D
```

## Recommended hosting

A small VPS with Docker (and Caddy for HTTPS), or any container platform that offers a persistent volume
(Fly.io, Railway). Run exactly one instance. Check current prices and free tiers yourself; nothing has been
registered or paid for.

## Environment variables

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | yes | The image sets `file:/data/hollow-saint.db`. Keep it on the volume. |
| `ADMIN_PASSWORD` | yes | At least 8 characters. In production a value starting with `change-me` is refused. |
| `SESSION_SECRET` | yes | At least 32 random characters: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Same refusal for `change-me`. |
| `NEXT_PUBLIC_SITE_URL` | **build time** | Public origin for canonical links, sitemap, Open Graph. It is inlined during `next build`, so it must be a Docker **build argument**, not only a runtime variable. |

## Docker

```bash
docker build --build-arg NEXT_PUBLIC_SITE_URL=https://your-domain -t hollow-saint .
docker run -d --name hollow-saint --restart unless-stopped \
  -p 127.0.0.1:3000:3000 -v hollow-saint-data:/data \
  -e ADMIN_PASSWORD='long-random-password' -e SESSION_SECRET='64-hex-chars...' \
  hollow-saint
# first run on an empty volume: load the ready-made catalogue once
docker exec hollow-saint node --experimental-strip-types --disable-warning=ExperimentalWarning prisma/seed.ts
```

At start the container runs `prisma migrate deploy` (idempotent) and then `next start`.
Put Caddy or nginx in front: `your-domain { reverse_proxy 127.0.0.1:3000 }`.

## Verify after deploy

1. `GET /en` and `GET /ru` return 200; `curl -I` shows `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`.
2. Place a test order, restart the container, open the order link again: it must still exist.
3. Sign in at `/en/admin` with `ADMIN_PASSWORD`.

## Updating and backups

- Update: `git pull`, rebuild the image, restart (migrations run on start). Re-seed only if the catalogue in
  `prisma/seed.ts` changed; the seed upserts the ready-made rings and removes catalogue rows that are not in the list.
- Back up the volume: `sqlite3 /data/hollow-saint.db ".backup '/backup/hs.db'"`.

## Known limits

- Checkout is a demo: orders get the status `paid_simulated`; no payment provider and no e-mail (see README).
- No Content-Security-Policy yet (Next.js inline scripts and the 3D scene need a nonce-based policy).
- Dev dependency advisories remain open (see the audit notes in the final report): `postcss` through `next` and the Prisma CLI chain.
