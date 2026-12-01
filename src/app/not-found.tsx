import Link from "next/link";
import { Container, Heading, Text } from "@/components/ui";
import en from "@/i18n/messages/en.json";
import { fontClassName } from "./fonts";

// Fallback for URLs that never reach a locale (for example /file.txt).
export default function RootNotFound() {
  return (
    <html lang="en" className={fontClassName}>
      <body>
        <Container className="py-20 md:py-32">
          <Heading variant="eyebrow">404</Heading>
          <Heading variant="section" as="h1" className="mt-8 max-w-4xl">
            {en.notFound.title}
          </Heading>
          <Text variant="muted" className="mt-8 max-w-xl">
            {en.notFound.text}
          </Text>
          <Link
            href="/en"
            className="mt-12 inline-block text-xs font-medium uppercase tracking-[0.16em] underline underline-offset-4"
          >
            {en.notFound.back}
          </Link>
        </Container>
      </body>
    </html>
  );
}
