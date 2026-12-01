import { getTranslations } from "next-intl/server";
import { buttonStyles, Container, Heading, Text } from "@/components/ui";
import { Link } from "@/i18n/navigation";

export default async function NotFoundPage() {
  const t = await getTranslations("notFound");

  return (
    <Container className="py-20 md:py-32">
      <Heading variant="eyebrow">404</Heading>
      <Heading variant="section" as="h1" className="mt-8 max-w-4xl">
        {t("title")}
      </Heading>
      <Text variant="muted" className="mt-8 max-w-xl">
        {t("text")}
      </Text>
      <Link href="/" className={`${buttonStyles("primary")} mt-12`}>
        {t("back")}
      </Link>
    </Container>
  );
}
