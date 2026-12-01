import { z } from "zod";
import { isSymmetric, RING_METALS, type RingShape } from "@/lib/constants";
import type { RingConfig } from "@/lib/schemas/ring-config";

export const CATALOG_TYPES = ["all", "symmetric", "asymmetric"] as const;
export const CATALOG_SORTS = ["price_asc", "price_desc"] as const;
/** The price filter is typed in whole pounds (VAT included) and has these outer limits. */
export const CATALOG_PRICE_LIMIT_GBP = 10_000;

export type CatalogQuery = {
  type: (typeof CATALOG_TYPES)[number];
  metal: "all" | (typeof RING_METALS)[number];
  /** Pounds, or null when the field is empty or invalid. */
  min: number | null;
  max: number | null;
  sort: (typeof CATALOG_SORTS)[number];
};

const typeSchema = z.enum(CATALOG_TYPES).catch("all");
const metalSchema = z.enum(["all", ...RING_METALS]).catch("all");
const sortSchema = z.enum(CATALOG_SORTS).catch("price_asc");
// A price is a whole number of pounds. Anything else (letters, negatives, decimals, huge values) means "no limit".
const poundsSchema = z
  .string()
  .regex(/^\d{1,5}$/)
  .transform(Number)
  .pipe(z.number().int().min(0).max(CATALOG_PRICE_LIMIT_GBP))
  .nullable()
  .catch(null);

type RawParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Turns the page's searchParams into a safe query. Never throws: bad values fall back to the default. */
export function parseCatalogQuery(params: RawParams): CatalogQuery {
  const min = poundsSchema.parse(first(params.min) ?? null);
  const max = poundsSchema.parse(first(params.max) ?? null);
  const swapped = min !== null && max !== null && min > max;
  return {
    type: typeSchema.parse(first(params.type)),
    metal: metalSchema.parse(first(params.metal)),
    min: swapped ? max : min,
    max: swapped ? min : max,
    sort: sortSchema.parse(first(params.sort)),
  };
}

export type CatalogEntry = { config: RingConfig; pricePence: number };

export function matchesQuery(entry: CatalogEntry, query: CatalogQuery): boolean {
  const shape: RingShape = entry.config.shape;
  if (query.type === "symmetric" && !isSymmetric(shape)) return false;
  if (query.type === "asymmetric" && isSymmetric(shape)) return false;
  if (query.metal !== "all" && entry.config.metal !== query.metal) return false;
  if (query.min !== null && entry.pricePence < query.min * 100) return false;
  if (query.max !== null && entry.pricePence > query.max * 100) return false;
  return true;
}

export function sortEntries<T extends { pricePence: number }>(entries: readonly T[], sort: CatalogQuery["sort"]): T[] {
  const sign = sort === "price_desc" ? -1 : 1;
  return [...entries].sort((a, b) => sign * (a.pricePence - b.pricePence));
}
