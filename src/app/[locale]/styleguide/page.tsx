import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import {
  ArrowIcon,
  Badge,
  Button,
  buttonStyles,
  Container,
  Divider,
  Heading,
  Input,
  Link,
  Price,
  Reveal,
  Text,
} from "@/components/ui";
import { Link as IntlLink } from "@/i18n/navigation";

type PageProps = { params: Promise<{ locale: string }> };

// Tailwind needs to see full class names, so the swatches are listed literally.
const swatches = [
  { token: "bg", className: "bg-bg" },
  { token: "surface", className: "bg-surface" },
  { token: "surface-raised", className: "bg-surface-raised" },
  { token: "hairline", className: "bg-hairline" },
  { token: "text", className: "bg-text" },
  { token: "muted", className: "bg-muted" },
  { token: "silver", className: "bg-silver" },
  { token: "accent", className: "bg-accent" },
  { token: "accent-hover", className: "bg-accent-hover" },
] as const;

export default async function StyleguidePage({ params }: PageProps) {
  if (process.env.NODE_ENV !== "development") {
    notFound();
  }
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "styleguide" });

  return (
    <Container className="space-y-20 py-16 md:py-24">
      <header>
        <Badge>{t("badge")}</Badge>
        <Heading variant="display" className="mt-8">
          {t("title")}
        </Heading>
        <Text variant="muted" className="mt-8 max-w-xl">
          {t("intro")}
        </Text>
      </header>

      <section aria-labelledby="sg-colors" className="space-y-8">
        <Heading variant="eyebrow" number="01" id="sg-colors">
          {t("colors")}
        </Heading>
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
          {swatches.map((swatch) => (
            <li key={swatch.token}>
              <div className={`${swatch.className} h-20 border border-hairline`} />
              <Text as="p" variant="mono" className="mt-2">
                {swatch.token}
              </Text>
            </li>
          ))}
        </ul>
      </section>

      <Divider />

      <section aria-labelledby="sg-type" className="space-y-8">
        <Heading variant="eyebrow" number="02" id="sg-type">
          {t("typography")}
        </Heading>
        <div className="grid gap-12 md:grid-cols-2">
          {(["specimenLatin", "specimenCyrillic"] as const).map((key) => (
            <div key={key} className="space-y-6">
              <Heading variant="display" as="p">
                {t(key)}
              </Heading>
              <Heading variant="section" as="p">
                {t(key)}
              </Heading>
              <Heading variant="title" as="p">
                {t(key)}
              </Heading>
            </div>
          ))}
        </div>
        <Text>{t("sampleBody")}</Text>
        <Text variant="muted">{t("sampleMuted")}</Text>
        <Text variant="mono">{t("sampleMono")} 0123456789</Text>
      </section>

      <Divider />

      <section aria-labelledby="sg-buttons" className="space-y-8">
        <Heading variant="eyebrow" number="03" id="sg-buttons">
          {t("buttons")}
        </Heading>
        <div className="flex flex-wrap items-center gap-x-10 gap-y-6">
          <Button>{t("primary")}</Button>
          <Button size="sm">{t("primarySmall")}</Button>
          <Button variant="ghost">{t("ghost")}</Button>
          <Button disabled>{t("primary")}</Button>
          <Button variant="ghost" disabled>
            {t("ghost")}
          </Button>
          <IntlLink href="/catalog" className={buttonStyles("ghost")}>
            {t("linkAsButton")}
            <ArrowIcon className="group-hover:translate-x-1" />
          </IntlLink>
        </div>
      </section>

      <Divider />

      <section aria-labelledby="sg-links" className="space-y-8">
        <Heading variant="eyebrow" number="04" id="sg-links">
          {t("links")}
        </Heading>
        <div className="flex flex-wrap gap-10">
          <Link href="/catalog">{t("linkSample")}</Link>
          <Link href="/about">{t("linkSample")}</Link>
        </div>
      </section>

      <Divider />

      <section aria-labelledby="sg-inputs" className="max-w-md space-y-8">
        <Heading variant="eyebrow" number="05" id="sg-inputs">
          {t("inputs")}
        </Heading>
        <Input label={t("inputLabel")} hint={t("inputHint")} placeholder="name@example.com" />
        <Input label={t("inputLabel")} error={t("inputError")} defaultValue="oops" />
        <Input label={t("inputLabel")} disabled defaultValue="disabled" />
      </section>

      <Divider />

      <section aria-labelledby="sg-misc" className="space-y-8">
        <Heading variant="eyebrow" number="06" id="sg-misc">
          {t("badgesPrices")}
        </Heading>
        <div className="flex flex-wrap items-center gap-8">
          <Badge>{t("badge")}</Badge>
          <Price pence={12900} />
          <Price pence={89000} />
          <Price pence={5} />
        </div>
      </section>

      <Divider />

      <section aria-labelledby="sg-hairlines" className="space-y-8">
        <Heading variant="eyebrow" number="07" id="sg-hairlines">
          {t("hairlines")}
        </Heading>
        <Text variant="muted">{t("hairlineNote")}</Text>
        <div className="border border-hairline p-8">
          <Divider />
          <div className="mt-8 grid grid-cols-3 gap-6">
            {["01", "02", "03"].map((n) => (
              <div key={n} className="border-t border-hairline pt-4 font-mono text-xs tabular-nums text-muted">
                {n}
              </div>
            ))}
          </div>
        </div>
      </section>

      <Divider />

      <section aria-labelledby="sg-motion" className="space-y-8">
        <Heading variant="eyebrow" number="08" id="sg-motion">
          {t("motion")}
        </Heading>
        <Text variant="muted">{t("motionNote")}</Text>
        <div className="grid gap-6 md:grid-cols-3">
          {[0, 0.08, 0.16].map((delay) => (
            <Reveal key={delay} delay={delay}>
              <div className="border border-hairline bg-surface p-8">
                <Text variant="mono">Reveal · {delay}s</Text>
              </div>
            </Reveal>
          ))}
        </div>
      </section>
    </Container>
  );
}
