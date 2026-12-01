import { setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { requireAdmin } from "@/features/admin/auth";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ locale: string }> };

/** /admin has no page of its own: a signed-in admin goes to the orders, anybody else to the login. */
export default async function AdminPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireAdmin(locale);
  redirect({ href: "/admin/orders", locale });
}
