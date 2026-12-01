"use client";

import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import { formatPrice } from "@/lib/money";
import { calculatePriceBreakdown } from "../pricing";
import { useConstructorStore } from "../store";

/** Total price with the VAT part. Updates on every change; `data-price` holds the pence for tests. */
export function PriceBlock() {
  const t = useTranslations("configurator");
  const locale = useLocale();
  const config = useConstructorStore((state) => state.config);
  const breakdown = useMemo(() => calculatePriceBreakdown(config), [config]);

  return (
    <div className="flex items-baseline justify-between gap-4" data-testid="price-block">
      <span className="text-xs uppercase tracking-[0.14em] text-muted">{t("price.total")}</span>
      <div className="text-right" aria-live="polite" aria-atomic="true">
        <p className="font-serif text-2xl text-text" data-testid="price" data-price={breakdown.totalPence}>
          {formatPrice(breakdown.totalPence, locale)}
        </p>
        <p className="text-xs text-muted" data-testid="price-vat" data-vat={breakdown.vatPence}>
          {t("price.vat", { vat: formatPrice(breakdown.vatPence, locale) })}
        </p>
      </div>
    </div>
  );
}
