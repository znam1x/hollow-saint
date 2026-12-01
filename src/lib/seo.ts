import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { BRAND_NAME } from "./constants";

/** The one shared social image (public/og.png, 1200x630). */
const OG_IMAGE = { url: "/og.png", width: 1200, height: 630 } as const;

type PageMetaKey = "home" | "catalog" | "constructor" | "cart" | "about" | "shipping" | "returns" | "privacy";

/** `en`, `ru` and `x-default` links for one path ("" is the home page). */
function languageAlternates(path: string): Record<string, string> {
  return {
    ...Object.fromEntries(routing.locales.map((locale) => [locale, `/${locale}${path}`])),
    "x-default": `/${routing.defaultLocale}${path}`,
  };
}

type BuildInput = {
  locale: string;
  /** Path without the locale, "" for the home page. */
  path: string;
  title: string;
  description: string;
  /** The home page shows the full title without the " — HOLLOW SAINT" suffix. */
  absoluteTitle?: boolean;
  noindex?: boolean;
};

/** Title, description, canonical, hreflang, Open Graph and Twitter card for one public page. */
export async function buildMetadata({ locale, path, title, description, absoluteTitle = false, noindex = false }: BuildInput): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: "meta" });
  const fullTitle = absoluteTitle ? title : `${title} — ${BRAND_NAME}`;
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: `/${locale}${path}`, languages: languageAlternates(path) },
    openGraph: {
      type: "website",
      siteName: BRAND_NAME,
      title: fullTitle,
      description,
      url: `/${locale}${path}`,
      locale: locale === "ru" ? "ru_RU" : "en_GB",
      images: [{ ...OG_IMAGE, alt: t("ogAlt") }],
    },
    twitter: { card: "summary_large_image", title: fullTitle, description, images: [OG_IMAGE.url] },
    ...(noindex ? { robots: { index: false, follow: false } } : {}),
  };
}

/** Metadata of a page whose texts live in the dictionary under `meta.pages.<key>`. */
export async function pageMetadata(locale: string, key: PageMetaKey, path: string, noindex = false): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: `meta.pages.${key}` });
  const tagline = key === "home" ? `${BRAND_NAME} — ${t("title")}` : t("title");
  return buildMetadata({
    locale,
    path,
    title: key === "home" ? tagline : t("title"),
    description: t("description"),
    absoluteTitle: key === "home",
    noindex,
  });
}
