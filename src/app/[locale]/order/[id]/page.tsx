import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getOrderView } from "@/features/checkout/service";
import { OrderStatusView } from "@/features/orders/OrderStatusView";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ locale: string; id: string }> };

/** The link is the only key to the order: keep it out of search engines. */
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "order" });
  return { title: t("metaTitle"), robots: { index: false, follow: false } };
}

export default async function OrderPage({ params }: PageProps) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  // A malformed id and an unknown id both give null here, so both end in the same 404.
  const view = await getOrderView(getDb(), id);
  if (!view) notFound();
  return <OrderStatusView view={view} locale={locale} />;
}
