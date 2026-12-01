import { getTranslations } from "next-intl/server";
import { Container, Heading, Reveal, Text } from "@/components/ui";

type LegalPageProps = {
  locale: string;
  /** Dictionary namespace under `pages`, for example "shipping". */
  page: "shipping" | "returns" | "privacy";
  /** Section keys in the order they are shown. */
  sections: readonly string[];
  /** Values for {placeholders} in the section texts. */
  values?: Record<string, string>;
};

/** A text page made of numbered sections (shipping, returns, privacy). Every text comes from the dictionary. */
export async function LegalPage({ locale, page, sections, values }: LegalPageProps) {
  const t = await getTranslations({ locale, namespace: `pages.${page}` });
  return (
    <Container className="py-12 md:py-20">
      <Heading variant="section" as="h1">
        {t("title")}
      </Heading>
      <Text variant="muted" className="mt-6 max-w-2xl text-lg">
        {t("intro")}
      </Text>
      <ol className="mt-14 grid gap-x-12 gap-y-10 border-t border-hairline pt-10 md:grid-cols-2">
        {sections.map((key, index) => (
          <li key={key}>
            <Reveal>
              <section aria-labelledby={`${page}-${key}`}>
                <p className="font-mono text-xs tabular-nums text-muted">{String(index + 1).padStart(2, "0")}</p>
                <Heading variant="title" as="h2" id={`${page}-${key}`} className="mt-4">
                  {t(`sections.${key}.title`)}
                </Heading>
                <Text variant="muted" className="mt-4 max-w-md">
                  {t(`sections.${key}.text`, values)}
                </Text>
              </section>
            </Reveal>
          </li>
        ))}
      </ol>
    </Container>
  );
}
