import { getTranslations } from "next-intl/server";
import { Container, Link, buttonStyles } from "@/components/ui";
import { logoutAction } from "./actions";

/** Small bar on the admin pages: where you are, and "Sign out" (a POST form, never a link). */
export async function AdminBar({ locale }: { locale: string }) {
  const t = await getTranslations({ locale, namespace: "admin" });
  return (
    <div className="border-b border-hairline">
      <Container className="flex items-center justify-between gap-4 py-4">
        <Link href="/admin/orders" className="text-xs font-medium uppercase tracking-[0.18em]">
          {t("orders.title")}
        </Link>
        <form action={logoutAction}>
          <input type="hidden" name="locale" value={locale} />
          <button type="submit" className={buttonStyles("ghost")} data-testid="admin-logout">
            {t("signOut")}
          </button>
        </form>
      </Container>
    </div>
  );
}
