import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { SITE_URL } from "@/lib/constants";

/** Private areas are not for search engines: the admin, the cart, checkout and order pages. */
const PRIVATE_SECTIONS = ["admin", "cart", "checkout", "order"] as const;

export default function robots(): MetadataRoute.Robots {
  const disallow = [
    "/api/",
    ...PRIVATE_SECTIONS.map((section) => `/${section}`),
    ...routing.locales.flatMap((locale) => PRIVATE_SECTIONS.map((section) => `/${locale}/${section}`)),
  ];
  return {
    rules: [{ userAgent: "*", allow: "/", disallow }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
