import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container, Heading } from "@/components/ui";
import { CheckoutForm } from "@/features/checkout/CheckoutForm";

type PageProps = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "checkout" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

export default async function CheckoutPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "checkout" });

  return (
    <Container className="py-12 md:py-20">
      <Heading variant="eyebrow">{t("eyebrow")}</Heading>
      <Heading variant="section" as="h1" className="mb-10 mt-6">
        {t("title")}
      </Heading>
      <CheckoutForm />
    </Container>
  );
}
