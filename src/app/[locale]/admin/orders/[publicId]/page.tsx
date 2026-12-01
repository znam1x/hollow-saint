import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container, Heading, Link } from "@/components/ui";
import { AdminBar } from "@/features/admin/AdminBar";
import { requireAdmin } from "@/features/admin/auth";
import { getAdminOrder } from "@/features/admin/service";
import { StatusForm } from "@/features/admin/StatusForm";
import { allowedTransitions } from "@/features/admin/transitions";
import { formatOrderNumber } from "@/features/checkout/publicId";
import { TotalsList } from "@/features/checkout/TotalsList";
import { statusLabelKey } from "@/features/orders/status";
import { SHIPPING_METHODS, type ShippingMethodId } from "@/lib/constants";
import { getDb } from "@/lib/db";
import { formatPrice, vatPortion } from "@/lib/money";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ locale: string; publicId: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "admin.detail" });
  return { title: t("metaTitle"), robots: { index: false, follow: false } };
}

export default async function AdminOrderPage({ params }: PageProps) {
  const { locale, publicId } = await params;
  setRequestLocale(locale);
  await requireAdmin(locale);

  const order = await getAdminOrder(getDb(), publicId);
  if (!order) notFound();

  const t = await getTranslations({ locale, namespace: "admin.detail" });
  const to = await getTranslations({ locale, namespace: "admin.orders" });
  const ts = await getTranslations({ locale, namespace: "order" });
  const tc = await getTranslations({ locale, namespace: "checkout" });
  const tcart = await getTranslations({ locale, namespace: "cart" });
  const tcfg = await getTranslations({ locale, namespace: "configurator" });

  const dateFormat = new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/London",
  });
  const statusLabel = (status: string) => ts(`status.${statusLabelKey(status)}`);
  const options = allowedTransitions(order.status).map((value) => ({ value, label: statusLabel(value) }));

  const methodId = order.shippingMethod in SHIPPING_METHODS ? (order.shippingMethod as ShippingMethodId) : null;
  const totals = {
    subtotalPence: order.subtotalPence,
    shippingPence: order.shippingPence,
    freeShipping: order.shippingMethod === "standard" && order.shippingPence === 0,
    totalPence: order.totalPence,
    vatPence: vatPortion(order.totalPence),
  };

  return (
    <>
      <AdminBar locale={locale} />
      <Container className="py-10 md:py-16">
        <Link href="/admin/orders">← {to("back")}</Link>
        <Heading variant="section" as="h1" className="mb-2 mt-6 font-mono" data-testid="admin-order-number">
          {formatOrderNumber(order.publicId)}
        </Heading>
        <p className="mb-10 text-muted">
          {dateFormat.format(new Date(order.createdAt))} ·{" "}
          <span data-testid="admin-order-status" data-status={order.status}>
            {statusLabel(order.status)}
          </span>
        </p>

        <div className="grid gap-12 lg:grid-cols-2">
          <section aria-labelledby="adm-contacts">
            <Heading variant="eyebrow" id="adm-contacts">
              {t("contacts")}
            </Heading>
            <dl className="mt-4 space-y-2 text-sm">
              <div>
                <dt className="text-muted">{t("name")}</dt>
                <dd>{order.name}</dd>
              </div>
              <div>
                <dt className="text-muted">{t("email")}</dt>
                <dd className="break-all">{order.email}</dd>
              </div>
            </dl>
            <Heading variant="eyebrow" className="mt-8" id="adm-address">
              {t("address")}
            </Heading>
            <address className="mt-4 text-sm not-italic" aria-labelledby="adm-address">
              {order.address.line1}
              <br />
              {order.address.line2 ? (
                <>
                  {order.address.line2}
                  <br />
                </>
              ) : null}
              {order.address.city}, {order.address.postcode}
              <br />
              {order.address.country}
            </address>
            <Heading variant="eyebrow" className="mt-8">
              {t("delivery")}
            </Heading>
            <p className="mt-4 text-sm">{methodId ? tc(`methods.${methodId}`) : order.shippingMethod}</p>
          </section>

          <section aria-labelledby="adm-status">
            <Heading variant="eyebrow" id="adm-status">
              {t("changeStatus")}
            </Heading>
            <div className="mt-4 max-w-sm">
              <StatusForm publicId={order.publicId} options={options} />
            </div>
          </section>
        </div>

        <section aria-labelledby="adm-items" className="mt-14">
          <Heading variant="eyebrow" id="adm-items">
            {t("items")}
          </Heading>
          <ul className="mt-6 divide-y divide-hairline border-y border-hairline">
            {order.items.map((item, index) => (
              <li key={index} className="grid gap-2 py-5 sm:grid-cols-[1fr_auto]" data-testid="admin-order-item">
                <div>
                  <p className="font-serif text-xl">
                    {item.custom ? tcart("customName") : ((locale === "ru" ? item.nameRu : item.nameEn) ?? tcart("unknownProduct"))}
                  </p>
                  <p className="mt-1 text-sm text-muted">
                    {t("size", { size: item.size })} · {t("quantity", { quantity: item.quantity })}
                  </p>
                  {item.custom && item.config ? (
                    <p className="mt-1 text-sm text-muted" data-testid="admin-order-config">
                      {tcart("customSummary", {
                        shape: tcfg(`shapes.${item.config.shape}`),
                        metal: tcfg(`metals.${item.config.metal}`),
                        finish: tcfg(`finishes.${item.config.finish}`),
                      })}
                      {item.config.stones.length > 0
                        ? `, ${item.config.stones.map((stone) => tcfg(`stones.${stone.stone}`)).join(", ")}`
                        : ""}
                      {item.config.engraving ? `, ${tcart("engraving", { text: item.config.engraving })}` : ""}
                    </p>
                  ) : null}
                </div>
                <p className="font-mono text-sm tabular-nums">{formatPrice(item.unitPricePence * item.quantity, locale)}</p>
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-14 grid gap-12 lg:grid-cols-2">
          <section aria-labelledby="adm-totals">
            <Heading variant="eyebrow" id="adm-totals">
              {t("totals")}
            </Heading>
            <div className="mt-6 max-w-sm">
              <TotalsList totals={totals} testIdPrefix="admin-order" />
            </div>
          </section>

          <section aria-labelledby="adm-history">
            <Heading variant="eyebrow" id="adm-history">
              {t("history")}
            </Heading>
            <ol className="mt-6 space-y-3 text-sm" data-testid="admin-order-history">
              <li>
                <span className="text-muted">{dateFormat.format(new Date(order.createdAt))}</span> — {t("placed")}
              </li>
              {order.events.map((event) => (
                <li key={event.id} data-testid="admin-order-event">
                  <span className="text-muted">{dateFormat.format(new Date(event.createdAt))}</span> —{" "}
                  {t("changedTo", { from: statusLabel(event.from), to: statusLabel(event.to) })}
                </li>
              ))}
            </ol>
          </section>
        </div>
      </Container>
    </>
  );
}
