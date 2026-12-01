import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { parseEnv } from "./src/lib/env";

// Fail fast with a readable message if .env is missing or invalid.
parseEnv(process.env);

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/**
 * Security headers. Stage 6 found that none were configured, so a minimal set is added here.
 * There is no Content-Security-Policy yet: Next.js inline scripts and the 3D scene need a
 * nonce-based policy, which is a separate piece of work.
 * Referrer-Policy matters for the order page: its URL is the only key to the order, and other
 * sites must not receive it in the Referer header.
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Do not announce the framework in an X-Powered-By header.
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        // The admin area: never indexed, never cached (the middleware sets the same two headers too).
        source: "/:locale(en|ru)/admin/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "no-store" },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
