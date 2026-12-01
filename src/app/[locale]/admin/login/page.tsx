import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container, Heading } from "@/components/ui";
import { redirect } from "@/i18n/navigation";
import { hasAdminSession } from "@/features/admin/auth";
import { LoginForm } from "@/features/admin/LoginForm";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "admin" });
  return { title: t("metaTitle"), robots: { index: false, follow: false } };
}

export default async function AdminLoginPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  if (await hasAdminSession()) redirect({ href: "/admin/orders", locale });
  const t = await getTranslations({ locale, namespace: "admin.login" });
  return (
    <Container className="py-16 md:py-24">
      <Heading variant="section" as="h1" className="mb-10">
        {t("title")}
      </Heading>
      <LoginForm />
    </Container>
  );
}
