import type { Product } from "@prisma/client";
import type { UkRingSize } from "@/lib/constants";
import { calculatePrice } from "../constructor/pricing";
import type { RequestLine } from "./schema";

/**
 * Server-side price of an order: the ONLY place where the price of an order line is decided.
 * - a ready ring costs what the database says now (`basePricePence`);
 * - a custom ring costs `calculatePrice(config)`, and the config has already passed Zod.
 * The request has no price fields at all (the schemas drop them), so there is nothing to trust.
 */

type PricingProduct = Pick<Product, "id" | "slug" | "nameEn" | "nameRu" | "basePricePence" | "config">;

type PricedItem = {
  productId: string | null;
  nameEn: string | null;
  nameRu: string | null;
  size: UkRingSize;
  quantity: number;
  unitPricePence: number;
  /** JSON string stored in `OrderItem.configSnapshot`. */
  configSnapshot: string;
};

type PriceLinesResult =
  | { ok: true; items: PricedItem[]; itemsPence: number }
  | { ok: false; code: "unavailable"; slugs: string[] };

export function priceLines(lines: readonly RequestLine[], products: readonly PricingProduct[]): PriceLinesResult {
  const bySlug = new Map(products.map((product) => [product.slug, product]));
  const missing: string[] = [];
  const items: PricedItem[] = [];

  for (const line of lines) {
    if (line.kind === "custom") {
      items.push({
        productId: null,
        nameEn: null,
        nameRu: null,
        size: line.configSnapshot.ukSize,
        quantity: line.quantity,
        unitPricePence: calculatePrice(line.configSnapshot),
        configSnapshot: JSON.stringify(line.configSnapshot),
      });
      continue;
    }
    const product = bySlug.get(line.productSlug);
    if (!product || !Number.isSafeInteger(product.basePricePence) || product.basePricePence < 0) {
      if (!missing.includes(line.productSlug)) missing.push(line.productSlug);
      continue;
    }
    items.push({
      productId: product.id,
      nameEn: product.nameEn,
      nameRu: product.nameRu,
      size: line.size,
      quantity: line.quantity,
      unitPricePence: product.basePricePence,
      configSnapshot: product.config,
    });
  }

  if (missing.length > 0) return { ok: false, code: "unavailable", slugs: missing };
  const itemsPence = items.reduce((sum, item) => sum + item.unitPricePence * item.quantity, 0);
  return { ok: true, items, itemsPence };
}

/** The slugs of the ready rings in a request (what to load from the database). */
export function readySlugs(lines: readonly RequestLine[]): string[] {
  return [...new Set(lines.flatMap((line) => (line.kind === "ready" ? [line.productSlug] : [])))];
}
