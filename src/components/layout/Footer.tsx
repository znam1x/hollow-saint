import { getTranslations } from "next-intl/server";
import { Container, Heading, Link, linkStyles, Text } from "@/components/ui";
import { Link as IntlLink } from "@/i18n/navigation";
import { BRAND_NAME, CONTACT_EMAIL, INFORMATION_ITEMS, NAV_ITEMS, VAT_PERCENT } from "@/lib/constants";

export async function Footer() {
  const t = await getTranslations("footer");
  const tNav = await getTranslations("nav");
  const shopItems = NAV_ITEMS.filter((item) => item.key !== "about");

  return (
    <footer className="mt-auto border-t border-hairline">
      <Container grid className="gap-y-12 py-16 md:py-24">
        <div className="col-span-4 md:col-span-3">
          <IntlLink href="/" className="inline-block text-sm font-semibold uppercase leading-none tracking-[0.32em] text-text">
            {BRAND_NAME}
          </IntlLink>
          <Text variant="muted" className="mt-6 max-w-[16rem] text-sm">
            {t("brandNote")}
          </Text>
        </div>

        <div className="col-span-2 md:col-span-3">
          <Heading variant="eyebrow" number="01">
            {t("shop.title")}
          </Heading>
          <ul className="mt-8 flex flex-col gap-4">
            {shopItems.map((item) => (
              <li key={item.key}>
                <Link href={item.href}>{tNav(item.key)}</Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="col-span-2 md:col-span-3">
          <Heading variant="eyebrow" number="02">
            {t("information.title")}
          </Heading>
          <ul className="mt-8 flex flex-col gap-4">
            {INFORMATION_ITEMS.map((item) => (
              <li key={item.key}>
                {/* A long Russian word ("Конфиденциальность") may wrap instead of sticking out at 375 px. */}
                <Link href={item.href} className="max-w-full [overflow-wrap:anywhere]">
                  {item.key === "about" ? tNav("about") : t(item.key)}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="col-span-4 md:col-span-3">
          <Heading variant="eyebrow" number="03">
            {t("contact.title")}
          </Heading>
          <ul className="mt-8 flex flex-col gap-4">
            <li>
              <a href={`mailto:${CONTACT_EMAIL}`} className={`${linkStyles} normal-case tracking-normal`}>
                {CONTACT_EMAIL}
              </a>
            </li>
            <li>
              <Text variant="muted" className="text-sm">
                {t("contact.city")}
              </Text>
            </li>
          </ul>
        </div>
      </Container>

      <div className="border-t border-hairline">
        <Container className="flex flex-col gap-2 py-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-mono text-xs text-muted">
            {t("copyright", { year: new Date().getFullYear(), brand: BRAND_NAME })}
          </p>
          <p className="font-mono text-xs text-muted">{t("vat", { percent: VAT_PERCENT })}</p>
        </Container>
      </div>
    </footer>
  );
}
