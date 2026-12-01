"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { Button, Container, Heading, Text } from "@/components/ui";
import en from "@/i18n/messages/en.json";
import ru from "@/i18n/messages/ru.json";
import { logger } from "@/lib/logger";
import "./globals.css";
import { fontClassName } from "./fonts";

type GlobalErrorProps = { error: Error & { digest?: string }; reset: () => void };

/**
 * The last resort: it replaces the whole page (including the layout) when even the layout fails.
 * It needs no session, no database and no translation provider: both dictionaries are imported
 * directly and the language is read from the address.
 */
export default function GlobalError({ error, reset }: GlobalErrorProps) {
  const pathname = usePathname() ?? "";
  const isRussian = pathname === "/ru" || pathname.startsWith("/ru/");
  const text = (isRussian ? ru : en).globalError;
  const lang = isRussian ? "ru" : "en";

  useEffect(() => {
    // Only the message and the digest are logged, never the page address or the user's data.
    logger.error("Global error", { message: error.message, digest: error.digest });
  }, [error]);

  return (
    <html lang={lang} className={fontClassName}>
      <body>
        <Container className="py-20 md:py-32">
          <Heading variant="eyebrow">500</Heading>
          <Heading variant="section" as="h1" className="mt-8 max-w-4xl">
            {text.title}
          </Heading>
          <Text variant="muted" className="mt-8 max-w-xl">
            {text.text}
          </Text>
          <div className="mt-12 flex flex-wrap items-center gap-x-10 gap-y-4">
            <Button onClick={reset}>{text.retry}</Button>
            {/* A plain link: the router may be what failed, so a full page load is the safe way out. */}
            <a href={`/${lang}`} className="text-xs font-medium uppercase tracking-[0.16em] text-muted underline underline-offset-4 hover:text-text">
              {text.home}
            </a>
          </div>
        </Container>
      </body>
    </html>
  );
}
