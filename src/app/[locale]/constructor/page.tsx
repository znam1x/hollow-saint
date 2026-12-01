import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ConstructorViewport } from "@/features/constructor/ConstructorViewport";
import { ConstructorPanel } from "@/features/constructor/ui/ConstructorPanel";
import { pageMetadata } from "@/lib/seo";

type PageProps = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, "constructor", "/constructor");
}

export default async function ConstructorPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "configurator" });

  return (
    <div className="grid lg:h-[calc(100svh-5rem)] lg:grid-cols-[minmax(0,65fr)_minmax(0,35fr)]">
      <h1 className="sr-only">{t("title")}</h1>
      <div className="p-3 lg:p-4">
        <ConstructorViewport />
      </div>
      <div className="lg:overflow-y-auto lg:border-l lg:border-hairline">
        <ConstructorPanel />
      </div>
    </div>
  );
}
