import type { MetadataRoute } from "next";
import { loadProducts } from "@/features/catalog/products";
import { routing } from "@/i18n/routing";
import { SITE_URL } from "@/lib/constants";

// Product pages come from the database, so the list is built on request, not at build time.
export const dynamic = "force-dynamic";

/** Public pages only ("" is the home page). No admin, cart, checkout or order pages. */
const STATIC_PATHS = ["", "/catalog", "/constructor", "/about", "/shipping", "/returns", "/privacy"] as const;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const products = await loadProducts(routing.defaultLocale);
  const paths = [...STATIC_PATHS, ...products.map((product) => `/product/${product.slug}`)];
  return paths.flatMap((path) =>
    routing.locales.map((locale) => ({
      url: `${SITE_URL}/${locale}${path}`,
      alternates: {
        languages: Object.fromEntries(routing.locales.map((other) => [other, `${SITE_URL}/${other}${path}`])),
      },
    })),
  );
}
