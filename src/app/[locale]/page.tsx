import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowIcon, buttonStyles, Container, Heading, Reveal, Text } from "@/components/ui";
import { Link as IntlLink } from "@/i18n/navigation";
import { loadProducts } from "@/features/catalog/products";
import { FEATURED_PIECES } from "@/lib/constants";
import { pageMetadata } from "@/lib/seo";

type PageProps = { params: Promise<{ locale: string }> };

const processSteps = ["design", "craft", "deliver"] as const;

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, "home", "");
}

export default async function HomePage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "pages.home" });
  // The featured tiles show the same thumbnails as the catalog (empty frame if one is missing).
  const thumbs = new Map((await loadProducts(locale)).map((product) => [product.slug, product.thumb] as const));

  return (
    <>
      <section className="relative overflow-hidden">
        <Container grid className="items-center gap-y-10 py-16 md:py-24 lg:py-28">
          {/* The ring floats over a soft red glow; decorative. */}
          <div
            aria-hidden="true"
            className="hero-stage relative col-span-4 mx-auto aspect-square w-[min(78vw,26rem)] md:order-2 md:col-span-5 md:w-full md:max-w-[34rem] md:justify-self-end"
          >
            <div className="hero-glow absolute inset-[8%] rounded-full" />
            <Image
              src="/hero-ring.png"
              alt=""
              width={1000}
              height={1000}
              priority
              sizes="(min-width: 768px) 544px, 78vw"
              unoptimized
              className="hero-ring pointer-events-none absolute left-1/2 top-1/2 w-[100%] max-w-none select-none"
            />
          </div>

          <div className="col-span-4 text-center md:order-1 md:col-span-7 md:text-left">
            <Heading variant="display" className="max-w-4xl md:text-[clamp(2.75rem,5.2vw,5.75rem)]">
              {t("hero.title")}
            </Heading>
            <span aria-hidden="true" className="mx-auto mt-8 block h-px w-16 bg-accent md:mx-0" />
            <Text variant="muted" className="mx-auto mt-8 max-w-md text-lg md:mx-0">
              {t("hero.text")}
            </Text>
            <div className="mt-10 flex flex-wrap items-center justify-center gap-x-10 gap-y-4 md:justify-start">
              <IntlLink href="/constructor" className={buttonStyles("primary")}>
                {t("hero.cta")}
              </IntlLink>
              <IntlLink href="/catalog" className={buttonStyles("ghost")}>
                {t("hero.catalog")}
                <ArrowIcon className="group-hover:translate-x-1" />
              </IntlLink>
            </div>
          </div>
        </Container>
      </section>

      <section className="border-t border-hairline">
        <Container grid className="gap-y-12 py-20 md:items-baseline md:py-32">
          <div className="col-span-4 md:col-span-4">
            <Heading variant="eyebrow" number="01">
              {t("process.eyebrow")}
            </Heading>
          </div>
          <div className="col-span-4 md:col-span-8">
            <Reveal>
              <Heading variant="section">{t("process.title")}</Heading>
            </Reveal>
          </div>
          <ol className="col-span-4 mt-6 grid gap-10 md:col-span-12 md:grid-cols-3 md:gap-6">
            {processSteps.map((step, index) => (
              <li key={step}>
                <Reveal delay={index * 0.08} className="border-t border-hairline pt-6">
                  <p className="font-mono text-xs tabular-nums text-muted">{String(index + 1).padStart(2, "0")}</p>
                  <Heading variant="title" className="mt-6">
                    {t(`process.${step}.title`)}
                  </Heading>
                  <Text variant="muted" className="mt-4 max-w-sm">
                    {t(`process.${step}.text`)}
                  </Text>
                </Reveal>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <section className="border-t border-hairline">
        <Container grid className="gap-y-12 py-20 md:items-baseline md:py-32">
          <div className="col-span-4 md:col-span-4">
            <Heading variant="eyebrow" number="02">
              {t("featured.eyebrow")}
            </Heading>
          </div>
          <div className="col-span-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-6 md:col-span-8">
            <Reveal>
              <Heading variant="section">{t("featured.title")}</Heading>
            </Reveal>
            <IntlLink href="/catalog" className={buttonStyles("ghost")}>
              {t("featured.viewAll")}
              <ArrowIcon className="group-hover:translate-x-1" />
            </IntlLink>
          </div>
          <ul className="col-span-4 mt-6 grid grid-cols-2 gap-4 md:col-span-12 md:grid-cols-4 md:gap-6">
            {FEATURED_PIECES.map((piece, index) => (
              <li key={piece.slug}>
                <Reveal delay={index * 0.06}>
                  <IntlLink href={`/product/${piece.slug}`} className="group block">
                    <div className="relative aspect-[3/4] border border-hairline bg-bg transition-colors duration-200 group-hover:border-accent-hover motion-reduce:transition-none">
                      {thumbs.get(piece.slug) ? (
                        <Image
                          src={thumbs.get(piece.slug) as string}
                          alt=""
                          fill
                          sizes="(min-width: 768px) 25vw, 50vw"
                          className="object-contain p-4 transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none"
                        />
                      ) : null}
                      <span className="absolute left-4 top-4 font-mono text-xs tabular-nums text-muted">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span
                        aria-hidden="true"
                        className="absolute bottom-0 left-0 h-px w-0 bg-accent-hover transition-[width] duration-200 group-hover:w-full motion-reduce:transition-none"
                      />
                    </div>
                    <p className="mt-4 font-serif text-lg leading-snug md:text-xl">
                      {t(`featured.items.${piece.key}`)}
                    </p>
                  </IntlLink>
                </Reveal>
              </li>
            ))}
          </ul>
        </Container>
      </section>
    </>
  );
}
