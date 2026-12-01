import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container, Heading, Link, buttonStyles } from "@/components/ui";
import { AdminBar } from "@/features/admin/AdminBar";
import { requireAdmin } from "@/features/admin/auth";
import { OrdersTable } from "@/features/admin/OrdersTable";
import { parseOrdersQuery, SEARCH_MAX_LENGTH } from "@/features/admin/ordersQuery";
import { listOrders } from "@/features/admin/service";
import { statusLabelKey } from "@/features/orders/status";
import { ORDER_STATUSES } from "@/lib/constants";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "admin.orders" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

export default async function AdminOrdersPage({ params, searchParams }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireAdmin(locale); // second layer: the middleware is not the only check

  const query = parseOrdersQuery(await searchParams);
  const data = await listOrders(getDb(), query);
  const t = await getTranslations({ locale, namespace: "admin.orders" });
  const ts = await getTranslations({ locale, namespace: "order" });

  const field = "border-0 border-b border-hairline bg-transparent py-3 text-base text-text focus-visible:border-silver";
  const label = "text-xs font-medium uppercase tracking-[0.16em] text-muted";

  return (
    <>
      <AdminBar locale={locale} />
      <Container className="py-10 md:py-16">
        <Heading variant="section" as="h1" className="mb-10">
          {t("title")}
        </Heading>

        {/* A plain GET form: the filter lives in the URL, so it works without JavaScript and can be bookmarked. */}
        <form method="get" role="search" className="mb-10 grid gap-6 sm:grid-cols-[14rem_1fr_auto] sm:items-end">
          <div className="flex flex-col gap-1">
            <label htmlFor="admin-filter-status" className={label}>
              {t("filterStatus")}
            </label>
            <select id="admin-filter-status" name="status" defaultValue={query.status ?? ""} className={field}>
              <option value="" className="bg-bg">
                {t("allStatuses")}
              </option>
              {ORDER_STATUSES.map((status) => (
                <option key={status} value={status} className="bg-bg">
                  {ts(`status.${statusLabelKey(status)}`)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="admin-filter-q" className={label}>
              {t("search")}
            </label>
            <input
              id="admin-filter-q"
              name="q"
              type="search"
              defaultValue={query.q}
              maxLength={SEARCH_MAX_LENGTH}
              autoComplete="off"
              aria-describedby="admin-filter-q-hint"
              className={field}
            />
            <p id="admin-filter-q-hint" className="pt-1 text-sm text-muted">
              {t("searchHint")}
            </p>
          </div>
          <div className="flex items-center gap-6">
            <button type="submit" className={buttonStyles("primary", "sm")} data-testid="admin-filter-apply">
              {t("apply")}
            </button>
            <Link href="/admin/orders">{t("reset")}</Link>
          </div>
        </form>

        <OrdersTable data={data} query={query} locale={locale} />
      </Container>
    </>
  );
}
