import { getTranslations } from "next-intl/server";
import { Container, Heading, Text } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { buttonStyles } from "@/components/ui";
import { SHIPPING_METHODS } from "@/lib/constants";
import { formatPrice, vatPortion } from "@/lib/money";
import { formatOrderNumber } from "../checkout/publicId";
import type { OrderView, OrderViewItem } from "../checkout/service";
import type { OrderTotals } from "../checkout/shipping";
import { TotalsList } from "../checkout/TotalsList";
import { ORDER_STEPS, stepProgress, statusLabelKey } from "./status";

type Props = { view: OrderView; locale: string };

/** The order page: number, date, status steps, items, delivery and totals. No personal data is shown. */
export async function OrderStatusView({ view, locale }: Props) {
  const t = await getTranslations({ locale, namespace: "order" });
  const tc = await getTranslations({ locale, namespace: "checkout" });
  const tcart = await getTranslations({ locale, namespace: "cart" });
  const tcfg = await getTranslations({ locale, namespace: "configurator" });

  const progress = stepProgress(view.status);
  const placed = new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/London",
    timeZoneName: "short",
  }).format(new Date(view.createdAt));

  const totals: OrderTotals = {
    subtotalPence: view.subtotalPence,
    shippingPence: view.shippingPence,
    freeShipping: view.shippingMethod === "standard" && view.shippingPence === 0,
    totalPence: view.totalPence,
    vatPence: vatPortion(view.totalPence),
  };
  const method = view.shippingMethod ? SHIPPING_METHODS[view.shippingMethod] : null;

  const nameOf = (item: OrderViewItem): string => {
    if (item.custom) return tcart("customName");
    const name = locale === "ru" ? item.nameRu : item.nameEn;
    return name ?? tcart("unknownProduct");
  };

  return (
    <Container className="py-12 md:py-20">
      <Heading variant="eyebrow">{t("eyebrow")}</Heading>
      <Heading variant="section" as="h1" className="mb-6 mt-6">
        {t("title")}
      </Heading>
      <p className="font-mono text-lg tabular-nums" data-testid="order-number" data-public-id={view.publicId}>
        {formatOrderNumber(view.publicId)}
      </p>
      <p className="mt-2 text-sm text-muted" data-testid="order-date">
        {t("placedOn", { date: placed })}
      </p>
      <p className="mt-6 max-w-xl border-l-2 border-accent pl-3 text-sm" data-testid="order-demo-note">
        {t("demoNote")}
      </p>

      <section aria-labelledby="order-status-title" className="mt-12">
        <Heading variant="eyebrow" id="order-status-title">
          {t("statusTitle")}
        </Heading>
        <p role="status" aria-live="polite" className="mt-4 font-serif text-2xl" data-testid="order-status" data-status={view.status}>
          {t(`status.${statusLabelKey(view.status)}`)}
        </p>
        {progress.kind === "cancelled" ? (
          <Text variant="muted" className="mt-2 max-w-xl" data-testid="order-cancelled">
            {t("cancelledText")}
          </Text>
        ) : null}
        <ol aria-label={t("stepsLabel")} className="mt-8 grid gap-px border border-hairline bg-hairline sm:grid-cols-4" data-testid="order-steps">
          {ORDER_STEPS.map((step, index) => {
            const current = progress.kind === "progress" && progress.current === index;
            const done = progress.kind === "progress" && progress.current > index;
            return (
              <li
                key={step}
                aria-current={current ? "step" : undefined}
                data-testid={`step-${step}`}
                data-state={current ? "current" : done ? "done" : "todo"}
                className={`bg-bg p-5 ${current || done ? "text-text" : "text-muted"}`}
              >
                <p className="font-mono text-xs tabular-nums tracking-[0.16em]">{String(index + 1).padStart(2, "0")}</p>
                <p className={`mt-3 font-serif text-lg ${current ? "underline decoration-accent decoration-2 underline-offset-8" : ""}`}>{t(`steps.${step}`)}</p>
                <p className="mt-2 text-sm text-muted">{t(`stepText.${step}`)}</p>
                <span className="sr-only">{current ? t("stepCurrent") : done ? t("stepDone") : t("stepTodo")}</span>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="mt-14 grid gap-12 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby="order-items-title">
          <Heading variant="eyebrow" id="order-items-title">
            {t("itemsTitle")}
          </Heading>
          <ul className="mt-6 divide-y divide-hairline border-y border-hairline" data-testid="order-item-list">
            {view.items.map((item, index) => (
              <li key={index} className="grid gap-2 py-5 sm:grid-cols-[1fr_auto]" data-testid="order-item">
                <div>
                  <p className="font-serif text-xl">{nameOf(item)}</p>
                  <p className="mt-1 text-sm text-muted">
                    {t("sizeAndQuantity", { size: item.size, quantity: item.quantity })}
                  </p>
                  {item.custom && item.config ? (
                    <div className="mt-1 text-sm text-muted" data-testid="order-item-config">
                      <p>
                        {tcart("customSummary", {
                          shape: tcfg(`shapes.${item.config.shape}`),
                          metal: tcfg(`metals.${item.config.metal}`),
                          finish: tcfg(`finishes.${item.config.finish}`),
                        })}
                      </p>
                      <p>
                        {item.config.stones.length > 0
                          ? t("stones", { list: item.config.stones.map((stone) => tcfg(`stones.${stone.stone}`)).join(", ") })
                          : t("noStones")}
                      </p>
                      {item.config.engraving ? <p>{tcart("engraving", { text: item.config.engraving })}</p> : null}
                    </div>
                  ) : null}
                </div>
                <div className="text-sm sm:text-right">
                  <p className="font-mono tabular-nums text-muted">{tcart("each", { price: formatPrice(item.unitPricePence, locale) })}</p>
                  <p className="mt-1 font-mono tabular-nums" data-price={item.unitPricePence * item.quantity}>
                    {formatPrice(item.unitPricePence * item.quantity, locale)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <aside aria-label={tc("summary")} className="h-fit border border-hairline p-6" data-testid="order-summary">
          <Heading variant="eyebrow">{tc("summary")}</Heading>
          {method && view.shippingMethod ? (
            <p className="mt-4 text-sm text-muted" data-testid="order-shipping-method">
              {tc(`methods.${view.shippingMethod}`)}, {tc("days", { min: method.minDays, max: method.maxDays })}
            </p>
          ) : null}
          <div className="mt-6">
            <TotalsList totals={totals} testIdPrefix="order" />
          </div>
        </aside>
      </div>

      <Link href="/catalog" className={`${buttonStyles("ghost")} mt-14`}>
        {t("continueShopping")}
      </Link>
    </Container>
  );
}
