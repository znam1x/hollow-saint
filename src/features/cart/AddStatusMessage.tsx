"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { AddStatus } from "./logic";
import { CART_LIMITS } from "./schema";

/** Result of "Add to cart", read out by screen readers. Limit messages are clear text, not silent. */
export function AddStatusMessage({ status }: { status: AddStatus | null }) {
  const t = useTranslations("cart");
  if (status === null) return <p role="status" className="min-h-5 text-sm" data-testid="add-status" />;

  const limit = status === "max_lines" || status === "max_quantity";
  const text =
    status === "max_lines"
      ? t("maxLines", { max: CART_LIMITS.maxLines })
      : status === "max_quantity"
        ? t("maxQuantity", { max: CART_LIMITS.maxQuantity })
        : status === "merged"
          ? t("addedMerged")
          : t("added");

  return (
    <p
      role="status"
      data-testid="add-status"
      data-status={status}
      className={`min-h-5 text-sm ${limit ? "border-l-2 border-accent pl-3 text-text" : "text-muted"}`}
    >
      {text}{" "}
      {!limit || status === "max_quantity" ? (
        <Link href="/cart" className="underline underline-offset-4">
          {t("viewCart")}
        </Link>
      ) : null}
    </p>
  );
}
