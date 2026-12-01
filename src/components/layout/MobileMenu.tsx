"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { buttonStyles, Container, Link } from "@/components/ui";
import { Link as IntlLink } from "@/i18n/navigation";
import { NAV_ITEMS } from "@/lib/constants";
import { LanguageSwitcher } from "./LanguageSwitcher";

/** Disclosure menu for screens below md. The panel hangs under the header. */
export function MobileMenu() {
  const t = useTranslations("header");
  const tNav = useTranslations("nav");
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const close = () => setOpen(false);

  return (
    <div className="md:hidden">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls="mobile-menu"
        aria-label={open ? t("menuClose") : t("menuOpen")}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex h-11 w-11 items-center justify-center text-text"
      >
        <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
          {open ? (
            <path d="M5 5l12 12M17 5L5 17" stroke="currentColor" strokeWidth="1.25" />
          ) : (
            <path d="M3 7h16M3 15h16" stroke="currentColor" strokeWidth="1.25" />
          )}
        </svg>
      </button>

      <div id="mobile-menu" hidden={!open} className="absolute inset-x-0 top-full border-b border-hairline bg-bg">
        <Container className="py-8">
          <nav aria-label={tNav("label")}>
            <ul className="flex flex-col gap-6">
              {NAV_ITEMS.map((item) => (
                <li key={item.key}>
                  <Link href={item.href} onClick={close}>
                    {tNav(item.key)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="mt-8 border-t border-hairline pt-6">
            <LanguageSwitcher testIdPrefix="mobile-lang" />
          </div>
          <IntlLink
            href="/constructor"
            onClick={close}
            className={`${buttonStyles("primary")} mt-8 w-full`}
          >
            {t("cta")}
          </IntlLink>
        </Container>
      </div>
    </div>
  );
}
