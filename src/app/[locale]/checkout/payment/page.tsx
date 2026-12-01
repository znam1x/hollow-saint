import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container, Heading } from "@/components/ui";
import { PaymentView } from "@/features/checkout/PaymentView";

type PageProps = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "payment" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

export default async function PaymentPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "payment" });

  return (
    <Container className="py-12 md:py-20">
      <Heading variant="eyebrow" number="03">
        {t("eyebrow")}
      </Heading>
      <Heading variant="section" as="h1" className="mb-10 mt-6">
        {t("title")}
      </Heading>
      <PaymentView />
    </Container>
  );
}
