import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { buildMetadata } from "@/lib/seo";
import { Container, Heading } from "@/components/ui";
import { ProductView } from "@/features/catalog/ProductView";
import { loadProduct } from "@/features/catalog/products";
import { Link } from "@/i18n/navigation";

type PageProps = {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Pick<PageProps, "params">): Promise<Metadata> {
  const { locale, slug } = await params;
  const product = await loadProduct(slug, locale);
  if (!product) return { title: "404", robots: { index: false, follow: false } };
  const t = await getTranslations({ locale, namespace: "meta.pages" });
  return buildMetadata({
    locale,
    path: `/product/${product.slug}`,
    title: product.name,
    description: product.description || t("productFallback"),
  });
}

export default async function ProductPage({ params, searchParams }: PageProps) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const product = await loadProduct(slug, locale);
  // Unknown or malformed slug: the localized 404 page, with a real 404 status.
  if (!product) notFound();

  const thumbMode = (await searchParams).thumb === "1";
  const t = await getTranslations({ locale, namespace: "product" });

  const view = (
    <ProductView
      slug={product.slug}
      name={product.name}
      description={product.description}
      pricePence={product.pricePence}
      config={product.config}
      thumb={product.thumb}
      thumbMode={thumbMode}
    />
  );
  if (thumbMode) return <div className="bg-bg p-0">{view}</div>;

  return (
    <Container className="py-10 md:py-16">
      <Link href="/catalog" className="text-xs uppercase tracking-[0.16em] text-muted underline underline-offset-4 hover:text-text">
        {t("back")}
      </Link>
      <Heading variant="eyebrow" className="mt-8">
        {t("eyebrow")}
      </Heading>
      <Heading variant="section" as="h1" className="mb-10 mt-4" data-testid="product-name">
        {product.name}
      </Heading>
      {view}
    </Container>
  );
}
