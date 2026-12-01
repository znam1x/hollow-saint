import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { LegalPage } from "@/components/layout/LegalPage";
import { FREE_STANDARD_SHIPPING_FROM_PENCE, MAKING_DAYS, SHIPPING_METHODS } from "@/lib/constants";
import { formatPrice } from "@/lib/money";
import { pageMetadata } from "@/lib/seo";

type PageProps = { params: Promise<{ locale: string }> };

const SECTIONS = ["making", "methods", "free", "area", "tracking", "address"] as const;

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, "shipping", "/shipping");
}

export default async function ShippingPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { standard, express } = SHIPPING_METHODS;
  return (
    <LegalPage
      locale={locale}
      page="shipping"
      sections={SECTIONS}
      values={{
        makingDays: `${MAKING_DAYS.min}–${MAKING_DAYS.max}`,
        standardPrice: formatPrice(standard.pence, locale),
        standardDays: `${standard.minDays}–${standard.maxDays}`,
        expressPrice: formatPrice(express.pence, locale),
        expressDays: `${express.minDays}–${express.maxDays}`,
        threshold: formatPrice(FREE_STANDARD_SHIPPING_FROM_PENCE, locale),
      }}
    />
  );
}
