import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { buttonStyles, Container, Heading, Reveal, Text } from "@/components/ui";
import { pageMetadata } from "@/lib/seo";
import { CatalogFilters } from "@/features/catalog/CatalogFilters";
import { matchesQuery, parseCatalogQuery, sortEntries } from "@/features/catalog/filters";
import { ProductCard } from "@/features/catalog/ProductCard";
import { loadProducts } from "@/features/catalog/products";
import { Link } from "@/i18n/navigation";

type PageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Pick<PageProps, "params">): Promise<Metadata> {
  const { locale } = await params;
  // The canonical address ignores filters and sorting.
  return pageMetadata(locale, "catalog", "/catalog");
}

export default async function CatalogPage({ params, searchParams }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "catalog" });

  // Everything in the address bar is untrusted: it goes through Zod and falls back to the default.
  const query = parseCatalogQuery(await searchParams);
  const all = await loadProducts(locale);
  const entries = all.map((product) => ({ product, config: product.config, pricePence: product.pricePence }));
  const shown = sortEntries(
    entries.filter((entry) => matchesQuery(entry, query)),
    query.sort,
  );

  return (
    <Container className="py-12 md:py-20">
      {/* Above the fold: no Reveal here, so the page title is painted at once (it is the LCP element). */}
      <Heading variant="eyebrow">{t("eyebrow")}</Heading>
      <Heading variant="section" as="h1" className="mt-6">
        {t("title")}
      </Heading>
      <Text variant="muted" className="mt-4 max-w-xl">
        {t("intro")}
      </Text>

      <div className="mt-10 border-y border-hairline py-6">
        <CatalogFilters query={query} locale={locale} />
      </div>

      <p className="mt-6 font-mono text-xs uppercase tracking-[0.16em] text-muted" role="status" data-testid="catalog-count" data-count={shown.length}>
        {t("shown", { count: shown.length })}
      </p>

      {shown.length === 0 ? (
        <div className="mt-8" data-testid="catalog-empty">
          <Text variant="muted">{t("empty")}</Text>
          <Link href="/catalog" className="mt-4 inline-block text-sm underline underline-offset-4">
            {t("emptyReset")}
          </Link>
        </div>
      ) : (
        <ul aria-label={t("listLabel")} className="mt-8 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-4" data-testid="catalog-list">
          {shown.map((entry, index) => (
            <ProductCard key={entry.product.slug} product={entry.product} locale={locale} priority={index < 4} />
          ))}
        </ul>
      )}

      <Reveal className="mt-20">
        <div className="flex flex-col items-start gap-5 border-t border-hairline pt-10">
          <Text variant="muted">{t("createText")}</Text>
          <Link href="/constructor" className={buttonStyles("primary")} data-testid="catalog-create">
            {t("create")}
          </Link>
        </div>
      </Reveal>
    </Container>
  );
}
