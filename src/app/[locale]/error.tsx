"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { Button, Container, Heading, Text } from "@/components/ui";
import { logger } from "@/lib/logger";

type ErrorPageProps = { error: Error & { digest?: string }; reset: () => void };

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  const t = useTranslations("error");

  useEffect(() => {
    logger.error("Unhandled UI error", { message: error.message, digest: error.digest });
  }, [error]);

  return (
    <Container className="py-20 md:py-32">
      <Heading variant="eyebrow">500</Heading>
      <Heading variant="section" as="h1" className="mt-8 max-w-4xl">
        {t("title")}
      </Heading>
      <Text variant="muted" className="mt-8 max-w-xl">
        {t("text")}
      </Text>
      <Button className="mt-12" onClick={reset}>
        {t("retry")}
      </Button>
    </Container>
  );
}
