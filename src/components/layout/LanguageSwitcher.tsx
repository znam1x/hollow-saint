"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { cn } from "@/lib/cn";

type LanguageSwitcherProps = {
  /** Prefix for data-testid, so the desktop and mobile copies stay distinguishable. */
  testIdPrefix?: string;
};

export function LanguageSwitcher({ testIdPrefix = "lang" }: LanguageSwitcherProps) {
  const locale = useLocale();
  const pathname = usePathname();
  const t = useTranslations("language");

  return (
    <nav aria-label={t("label")}>
      <ul className="flex items-center gap-4 text-xs font-medium uppercase tracking-[0.16em]">
        {routing.locales.map((target) => (
          <li key={target}>
            <Link
              href={pathname}
              locale={target}
              hrefLang={target}
              lang={target}
              aria-label={t(target)}
              aria-current={target === locale ? "true" : undefined}
              data-testid={`${testIdPrefix}-${target}`}
              className={cn(
                "inline-flex min-h-11 min-w-11 items-center justify-center border-b-2 transition-colors duration-200 motion-reduce:transition-none",
                target === locale
                  ? "border-accent-hover text-text"
                  : "border-transparent text-muted hover:text-text",
              )}
            >
              {target}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
