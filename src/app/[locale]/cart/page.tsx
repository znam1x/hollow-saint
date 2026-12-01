import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container, Heading } from "@/components/ui";
import { CartView } from "@/features/cart/CartView";
import { pageMetadata } from "@/lib/seo";

type PageProps = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  // A private page: it is not indexed and not in the sitemap.
  return pageMetadata(locale, "cart", "/cart", true);
}

export default async function CartPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "cart" });

  return (
    <Container className="py-12 md:py-20">
      <Heading variant="eyebrow">{t("eyebrow")}</Heading>
      <Heading variant="section" as="h1" className="mb-10 mt-6">
        {t("title")}
      </Heading>
      <CartView />
    </Container>
  );
}
