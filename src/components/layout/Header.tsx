import { getTranslations } from "next-intl/server";
import { buttonStyles, Container, Link } from "@/components/ui";
import { Link as IntlLink } from "@/i18n/navigation";
import { CartCounter } from "@/features/cart/CartCounter";
import { BRAND_NAME, NAV_ITEMS } from "@/lib/constants";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { MobileMenu } from "./MobileMenu";

export async function Header() {
  const t = await getTranslations("nav");
  const tHeader = await getTranslations("header");

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-bg">
      <Container className="flex h-16 items-center justify-between gap-4 md:h-20 lg:gap-6">
        {/* Wordmark: sans caps with wide tracking. It reads the same in every locale and
            leaves the serif for headings. Tracking is tighter on tablets so the row fits at 768 px. */}
        <IntlLink href="/" className="text-sm font-semibold uppercase tracking-[0.24em] text-text lg:tracking-[0.32em]">
          {BRAND_NAME}
        </IntlLink>

        <nav aria-label={t("label")} className="hidden md:block">
          <ul className="flex items-center gap-6 lg:gap-10">
            {NAV_ITEMS.map((item) => (
              <li key={item.key}>
                <Link href={item.href}>{t(item.key)}</Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-4 lg:gap-8">
          <div className="hidden md:block">
            <LanguageSwitcher />
          </div>
          <CartCounter />
          <IntlLink href="/constructor" className={`${buttonStyles("primary", "sm")} max-md:hidden`}>
            {tHeader("cta")}
          </IntlLink>
          <MobileMenu />
        </div>
      </Container>
    </header>
  );
}
