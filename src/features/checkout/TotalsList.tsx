import { useLocale, useTranslations } from "next-intl";
import { formatPrice } from "@/lib/money";
import type { OrderTotals } from "./shipping";

/** Items, delivery, VAT and the total. Works in server and client components. */
export function TotalsList({ totals, testIdPrefix = "totals" }: { totals: OrderTotals; testIdPrefix?: string }) {
  const t = useTranslations("checkout");
  const locale = useLocale();
  return (
    <dl className="space-y-3 text-sm">
      <div className="flex justify-between gap-4">
        <dt className="text-muted">{t("items")}</dt>
        <dd className="font-mono tabular-nums" data-testid={`${testIdPrefix}-items`} data-price={totals.subtotalPence}>
          {formatPrice(totals.subtotalPence, locale)}
        </dd>
      </div>
      <div className="flex justify-between gap-4">
        <dt className="text-muted">{t("shipping")}</dt>
        <dd className="font-mono tabular-nums" data-testid={`${testIdPrefix}-shipping`} data-price={totals.shippingPence}>
          {totals.freeShipping ? t("free") : formatPrice(totals.shippingPence, locale)}
        </dd>
      </div>
      <div className="flex justify-between gap-4">
        <dt className="text-muted">{t("vat")}</dt>
        <dd className="font-mono tabular-nums" data-testid={`${testIdPrefix}-vat`} data-price={totals.vatPence}>
          {formatPrice(totals.vatPence, locale)}
        </dd>
      </div>
      <div className="flex items-baseline justify-between gap-4 border-t border-hairline pt-4">
        <dt>{t("total")}</dt>
        <dd className="font-serif text-2xl" data-testid={`${testIdPrefix}-total`} data-price={totals.totalPence}>
          {formatPrice(totals.totalPence, locale)}
        </dd>
      </div>
    </dl>
  );
}
