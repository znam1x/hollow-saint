"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { Link } from "@/i18n/navigation";
import { countPieces } from "./logic";
import { hydrateCart, useCartStore } from "./store";

/**
 * Cart link in the header. It also reads localStorage once for the whole site.
 * Zero pieces: an empty round badge. Otherwise the badge shows the real number of pieces.
 */
export function CartCounter() {
  const t = useTranslations("cart");
  const count = useCartStore((state) => countPieces(state.lines));

  useEffect(() => {
    void hydrateCart();
  }, []);

  return (
    <Link
      href="/cart"
      aria-label={t("label", { count })}
      data-testid="cart-link"
      className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 text-muted transition-colors duration-200 hover:text-text motion-reduce:transition-none"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M5 8h14l-1 12H6L5 8Z" stroke="currentColor" strokeWidth="1.25" />
        <path d="M9 8V7a3 3 0 0 1 6 0v1" stroke="currentColor" strokeWidth="1.25" />
      </svg>
      <span
        data-testid="cart-count"
        data-count={count}
        aria-hidden="true"
        className={
          count > 0
            ? "inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-text px-1 font-mono text-[11px] tabular-nums text-bg"
            : "inline-block h-3 w-3 rounded-full border border-muted"
        }
      >
        {count > 0 ? count : null}
      </span>
    </Link>
  );
}
