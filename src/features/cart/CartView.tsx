"use client";

import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import { buttonStyles, Text } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { formatPrice } from "@/lib/money";
import { cartTotals, changedPrices, lineKey, unitPrice } from "./logic";
import { QuantityStepper } from "./QuantityStepper";
import { CART_LIMITS, type CartLine } from "./schema";
import { useCartStore } from "./store";
import { useFreshPrices } from "./useFreshPrices";

export function CartView() {
  const t = useTranslations("cart");
  const tc = useTranslations("configurator");
  const locale = useLocale();
  const lines = useCartStore((state) => state.lines);
  const hydrated = useCartStore((state) => state.hydrated);
  const setQuantity = useCartStore((state) => state.setQuantity);
  const remove = useCartStore((state) => state.remove);
  const clear = useCartStore((state) => state.clear);

  const slugs = useMemo(() => lines.flatMap((line) => (line.kind === "ready" ? [line.productSlug] : [])), [lines]);
  const fresh = useFreshPrices(slugs, hydrated);

  const freshPrices = useMemo(() => {
    const prices: Record<string, number> = {};
    for (const [slug, product] of Object.entries(fresh ?? {})) prices[slug] = product.pricePence;
    return prices;
  }, [fresh]);
  // Rings that the database no longer has (only known once the answer has arrived).
  const missing = useMemo(
    () => (fresh === null ? [] : slugs.filter((slug) => fresh[slug] === undefined)),
    [fresh, slugs],
  );
  const changed = useMemo(() => changedPrices(lines, freshPrices), [lines, freshPrices]);
  const totals = cartTotals(lines, freshPrices, missing);

  if (!hydrated) {
    return (
      <p role="status" className="min-h-[9.5rem] text-muted" data-testid="cart-loading">
        {t("loading")}
      </p>
    );
  }

  if (lines.length === 0) {
    return (
      <div data-testid="cart-empty">
        <p className="font-serif text-2xl">{t("empty")}</p>
        <Text variant="muted" className="mt-3 max-w-md">
          {t("emptyText")}
        </Text>
        <Link href="/catalog" className={`${buttonStyles("primary")} mt-8`}>
          {t("emptyCta")}
        </Link>
      </div>
    );
  }

  const nameOf = (line: CartLine): string => {
    if (line.kind === "custom") return t("customName");
    const product = fresh?.[line.productSlug];
    if (!product) return t("unknownProduct");
    return locale === "ru" ? product.nameRu : product.nameEn;
  };

  return (
    <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div>
        {changed.map((slug) => {
          const line = lines.find((item) => item.kind === "ready" && item.productSlug === slug);
          const product = fresh?.[slug];
          if (!line || line.kind !== "ready" || !product) return null;
          return (
            <p key={slug} role="alert" data-testid="price-changed" className="mb-4 border-l-2 border-accent pl-3 text-sm">
              {t("priceChanged", {
                name: locale === "ru" ? product.nameRu : product.nameEn,
                old: formatPrice(line.pricePenceSeen, locale),
                now: formatPrice(product.pricePence, locale),
              })}
            </p>
          );
        })}

        <ul aria-label={t("listLabel")} className="divide-y divide-hairline border-y border-hairline" data-testid="cart-list">
          {lines.map((line) => {
            const key = lineKey(line);
            const name = nameOf(line);
            const unavailable = line.kind === "ready" && missing.includes(line.productSlug);
            const each = unitPrice(line, freshPrices);
            return (
              <li key={key} data-testid="cart-row" data-kind={line.kind} data-quantity={line.quantity} className="grid gap-4 py-6 sm:grid-cols-[1fr_auto] sm:items-start">
                <div>
                  <p className="font-serif text-xl">{name}</p>
                  <p className="mt-1 text-sm text-muted">{t("size", { size: line.size })}</p>
                  {line.kind === "custom" ? (
                    <div className="mt-1 text-sm text-muted">
                      <p>
                        {t("customSummary", {
                          shape: tc(`shapes.${line.configSnapshot.shape}`),
                          metal: tc(`metals.${line.configSnapshot.metal}`),
                          finish: tc(`finishes.${line.configSnapshot.finish}`),
                        })}
                      </p>
                      {line.configSnapshot.stones.length > 0 ? <p>{t("stones", { count: line.configSnapshot.stones.length })}</p> : null}
                      {line.configSnapshot.engraving ? <p>{t("engraving", { text: line.configSnapshot.engraving })}</p> : null}
                    </div>
                  ) : null}
                  <p className="mt-2 font-mono text-xs tabular-nums text-muted">{t("each", { price: formatPrice(each, locale) })}</p>
                  {unavailable ? (
                    <p role="alert" data-testid="unavailable" className="mt-3 border-l-2 border-accent pl-3 text-sm">
                      {t("unavailable", { name })}
                    </p>
                  ) : null}
                  {line.quantity >= CART_LIMITS.maxQuantity ? (
                    <p className="mt-3 text-sm text-muted" data-testid="max-quantity-note">
                      {t("maxQuantity", { max: CART_LIMITS.maxQuantity })}
                    </p>
                  ) : null}
                </div>
                <div className="flex items-center justify-between gap-6 sm:flex-col sm:items-end">
                  <QuantityStepper
                    value={line.quantity}
                    onChange={(value) => setQuantity(key, value)}
                    decreaseLabel={t("decrease", { name })}
                    increaseLabel={t("increase", { name })}
                    groupLabel={t("quantityGroup", { name })}
                    testId="row-quantity"
                  />
                  <p className="font-mono text-sm tabular-nums" data-testid="row-total" data-price={each * line.quantity}>
                    {formatPrice(each * line.quantity, locale)}
                  </p>
                  <button
                    type="button"
                    aria-label={t("removeLabel", { name })}
                    data-testid="row-remove"
                    onClick={() => remove(key)}
                    className="text-xs uppercase tracking-[0.16em] text-muted underline underline-offset-4 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2"
                  >
                    {t("remove")}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>

        {lines.length >= CART_LIMITS.maxLines ? (
          <p className="mt-4 text-sm text-muted" data-testid="max-lines-note">
            {t("maxLines", { max: CART_LIMITS.maxLines })}
          </p>
        ) : null}

        <button
          type="button"
          data-testid="cart-clear"
          onClick={clear}
          className="mt-6 text-xs uppercase tracking-[0.16em] text-muted underline underline-offset-4 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {t("clear")}
        </button>
      </div>

      <aside aria-label={t("summary")} className="h-fit border border-hairline p-6" data-testid="cart-summary">
        <dl className="space-y-3 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-muted">{t("pieces")}</dt>
            <dd className="font-mono tabular-nums" data-testid="summary-pieces">{totals.pieces}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">{t("sum")}</dt>
            <dd className="font-mono tabular-nums" data-testid="summary-sum" data-price={totals.sumPence}>{formatPrice(totals.sumPence, locale)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">{t("vat")}</dt>
            <dd className="font-mono tabular-nums" data-testid="summary-vat" data-price={totals.vatPence}>{formatPrice(totals.vatPence, locale)}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 border-t border-hairline pt-4">
            <dt>{t("total")}</dt>
            <dd className="font-serif text-2xl" data-testid="summary-total" data-price={totals.totalPence}>{formatPrice(totals.totalPence, locale)}</dd>
          </div>
        </dl>
        <p className="mt-4 text-xs text-muted">{t("noDelivery")}</p>
        <p className="mt-1 text-xs text-muted">{t("displayOnly")}</p>
        {missing.length > 0 ? (
          <button type="button" disabled data-testid="checkout" className={`${buttonStyles("primary")} mt-6 w-full`}>
            {t("checkout")}
          </button>
        ) : (
          <Link href="/checkout" data-testid="checkout" className={`${buttonStyles("primary")} mt-6 w-full`}>
            {t("checkout")}
          </Link>
        )}
      </aside>
    </div>
  );
}
