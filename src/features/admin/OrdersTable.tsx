import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { formatPrice } from "@/lib/money";
import { formatOrderNumber } from "@/features/checkout/publicId";
import { statusLabelKey } from "@/features/orders/status";
import { ordersQueryString, type OrdersQuery } from "./ordersQuery";
import type { OrdersPage } from "./service";

const linkClass = "underline decoration-hairline underline-offset-4 hover:decoration-text";

/** The order table. On narrow screens it scrolls sideways inside a focusable region (keyboard users can scroll it). */
export async function OrdersTable({ data, query, locale }: { data: OrdersPage; query: OrdersQuery; locale: string }) {
  const t = await getTranslations({ locale, namespace: "admin.orders" });
  const ts = await getTranslations({ locale, namespace: "order" });
  const dateFormat = new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/London",
  });

  return (
    <>
      <p className="mb-4 text-sm text-muted" data-testid="admin-orders-count">
        {t("count", { count: data.total })}
      </p>
      {data.rows.length === 0 ? (
        <p className="border-y border-hairline py-10 text-muted" data-testid="admin-orders-empty">
          {t("empty")}
        </p>
      ) : (
        <div
          role="region"
          aria-label={t("caption")}
          tabIndex={0}
          className="overflow-x-auto border-y border-hairline focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <table className="w-full min-w-[40rem] border-collapse text-left text-sm" data-testid="admin-orders-table">
            <caption className="sr-only">{t("caption")}</caption>
            <thead>
              <tr className="border-b border-hairline text-xs uppercase tracking-[0.16em] text-muted">
                <th scope="col" className="py-3 pr-4 font-medium">{t("publicId")}</th>
                <th scope="col" className="py-3 pr-4 font-medium">{t("date")}</th>
                <th scope="col" className="py-3 pr-4 font-medium">{t("email")}</th>
                <th scope="col" className="py-3 pr-4 text-right font-medium">{t("total")}</th>
                <th scope="col" className="py-3 font-medium">{t("status")}</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row) => (
                <tr key={row.publicId} className="border-b border-hairline last:border-b-0" data-testid="admin-order-row">
                  <th scope="row" className="py-3 pr-4 font-mono font-normal tabular-nums">
                    <Link
                      href={`/admin/orders/${row.publicId}`}
                      aria-label={t("open", { id: formatOrderNumber(row.publicId) })}
                      className={linkClass}
                    >
                      {formatOrderNumber(row.publicId)}
                    </Link>
                  </th>
                  <td className="py-3 pr-4 text-muted">{dateFormat.format(new Date(row.createdAt))}</td>
                  <td className="py-3 pr-4 break-all">{row.email}</td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums">{formatPrice(row.totalPence, locale)}</td>
                  <td className="py-3" data-status={row.status}>
                    {ts(`status.${statusLabelKey(row.status)}`)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data.pages > 1 ? (
        <nav aria-label={t("pagination")} className="mt-6 flex items-center justify-between gap-4 text-sm">
          {data.page > 1 ? (
            <Link href={`/admin/orders${ordersQueryString({ ...query, page: data.page - 1 })}`} rel="prev" className={linkClass}>
              {t("prev")}
            </Link>
          ) : (
            <span aria-hidden="true" />
          )}
          <span className="text-muted" data-testid="admin-orders-page">
            {t("pageOf", { page: data.page, pages: data.pages })}
          </span>
          {data.page < data.pages ? (
            <Link href={`/admin/orders${ordersQueryString({ ...query, page: data.page + 1 })}`} rel="next" className={linkClass}>
              {t("next")}
            </Link>
          ) : (
            <span aria-hidden="true" />
          )}
        </nav>
      ) : null}
    </>
  );
}
