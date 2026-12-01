FROM node:22-slim

# Prisma needs OpenSSL at runtime.
RUN apt-get update -y && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*

WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

COPY . .

# NEXT_PUBLIC_* values are inlined into the bundle at build time: pass the real public URL,
#   docker build --build-arg NEXT_PUBLIC_SITE_URL=https://your-domain .
ARG NEXT_PUBLIC_SITE_URL=https://example.invalid

# Some pages are prerendered from the product catalogue, so the build needs a throw-away database
# with the schema and the catalogue. It is deleted at the end of this step; the real database lives
# on the /data volume. These variables only need to be valid: real values are given at start.
RUN export NODE_ENV=production DATABASE_URL=file:/tmp/build.db ADMIN_PASSWORD=build-time-only-password \
        SESSION_SECRET=build-time-only-secret-build-time-only NEXT_PUBLIC_SITE_URL="${NEXT_PUBLIC_SITE_URL}" \
    && npx prisma migrate deploy \
    && node --experimental-strip-types --disable-warning=ExperimentalWarning prisma/seed.ts \
    && npm run build \
    && rm -f /tmp/build.db*

ENV NODE_ENV=production \
    PORT=3000 \
    DATABASE_URL=file:/data/hollow-saint.db

RUN useradd --create-home --uid 10001 app && mkdir -p /data && chown -R app /data /app/.next
USER app
VOLUME ["/data"]
EXPOSE 3000

# Apply migrations (idempotent), then start. On an empty volume the catalogue must be seeded once, see DEPLOY.md.
CMD ["sh", "-c", "npx prisma migrate deploy && npx next start -H 0.0.0.0 -p ${PORT}"]
