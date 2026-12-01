import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container, Heading, Reveal, Text } from "@/components/ui";
import { pageMetadata } from "@/lib/seo";

type PageProps = { params: Promise<{ locale: string }> };

const STORY = ["p1", "p2", "p3"] as const;
const PRINCIPLES = ["one", "two", "three"] as const;

/** Free-licence photos (Unsplash) in /public/about; decorative, so they carry no alt text. */
const PRINCIPLE_PHOTOS: Record<(typeof PRINCIPLES)[number], string> = {
  one: "/about/handmade.jpg",
  two: "/about/metal.jpg",
  three: "/about/checked.jpg",
};

/** A framed photo that matches the site: hairline border, slightly muted colour, no rounding. */
function Photo({
  src,
  className,
  position = "center",
  sizes,
}: {
  src: string;
  className?: string;
  position?: string;
  sizes: string;
}) {
  return (
    <div
      className={`relative overflow-hidden border border-hairline bg-surface ${className ?? ""}`}
    >
      <Image
        src={src}
        alt=""
        fill
        sizes={sizes}
        className="object-cover saturate-[0.8]"
        style={{ objectPosition: position }}
      />
    </div>
  );
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, "about", "/about");
}

export default async function AboutPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "pages.about" });

  return (
    <>
      <section>
        <Container grid className="gap-y-10 py-12 md:py-20">
          <div className="col-span-4 md:col-span-12">
            <Heading variant="eyebrow">{t("eyebrow")}</Heading>
            <Heading variant="display" as="h1" className="mt-8 max-w-5xl">
              {t("title")}
            </Heading>
          </div>
          <Photo
            src="/about/story.jpg"
            sizes="(min-width: 768px) 30vw, 100vw"
            className="col-span-4 aspect-[4/3] md:col-span-4 md:row-start-2 md:aspect-[4/5]"
          />
          <div className="col-span-4 md:col-span-8 md:col-start-5 md:row-start-2">
            <Heading variant="section" as="h2" className="mb-10">
              {t("story.title")}
            </Heading>
            <div className="space-y-6">
              {STORY.map((key, index) => {
                const paragraph = (
                  <Text variant="muted" className="text-lg">
                    {t(`story.${key}`)}
                  </Text>
                );
                // The first paragraph is in the first screen: it appears at once, the rest reveal.
                return index === 0 ? (
                  <div key={key}>{paragraph}</div>
                ) : (
                  <Reveal key={key}>{paragraph}</Reveal>
                );
              })}
            </div>
          </div>
        </Container>
      </section>

      <section className="border-t border-hairline" aria-labelledby="about-principles">
        <Container grid className="gap-y-12 py-20 md:items-baseline md:py-32">
          <div className="col-span-4 md:col-span-4">
            <Heading variant="eyebrow" number="01">
              {t("principles.eyebrow")}
            </Heading>
          </div>
          <div className="col-span-4 md:col-span-8">
            <Heading variant="section" as="h2" id="about-principles">
              {t("principles.title")}
            </Heading>
          </div>
          <ol className="col-span-4 mt-6 grid gap-10 md:col-span-12 md:grid-cols-3 md:gap-6">
            {PRINCIPLES.map((key, index) => (
              <li key={key}>
                <Reveal delay={index * 0.08}>
                  <Photo
                    src={PRINCIPLE_PHOTOS[key]}
                    sizes="(min-width: 768px) 33vw, 100vw"
                    className="aspect-[4/3]"
                    position={key === "three" ? "50% 30%" : "center"}
                  />
                  <div className="mt-6 border-t border-hairline pt-6">
                    <p className="font-mono text-xs tabular-nums text-muted">
                      {String(index + 1).padStart(2, "0")}
                    </p>
                    <Heading variant="title" as="h3" className="mt-6">
                      {t(`principles.${key}.title`)}
                    </Heading>
                    <Text variant="muted" className="mt-4 max-w-sm">
                      {t(`principles.${key}.text`)}
                    </Text>
                  </div>
                </Reveal>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <section className="border-t border-hairline" aria-labelledby="about-workshop">
        <Container grid className="gap-y-10 py-20 md:items-baseline md:py-32">
          <div className="col-span-4 md:col-span-4">
            <Heading variant="eyebrow" number="02">
              {t("workshop.eyebrow")}
            </Heading>
          </div>
          <div className="col-span-4 md:col-span-8">
            <Reveal>
              <Heading variant="section" as="h2" id="about-workshop">
                {t("workshop.title")}
              </Heading>
              <Text variant="muted" className="mt-8 max-w-xl text-lg">
                {t("workshop.text")}
              </Text>
            </Reveal>
          </div>
          <Reveal className="col-span-4 md:col-span-12">
            <Photo
              src="/about/workshop.jpg"
              sizes="(min-width: 1280px) 1280px, 100vw"
              className="aspect-[4/3] md:aspect-[16/9]"
              position="50% 42%"
            />
          </Reveal>
        </Container>
      </section>
    </>
  );
}
