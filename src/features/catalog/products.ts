import { existsSync } from "node:fs";
import path from "node:path";
import { getDb } from "@/lib/db";
import { ringConfigSchema, type RingConfig } from "@/lib/schemas/ring-config";
import { productSlugSchema } from "../cart/schema";

/** Server-only helpers: they use Prisma and the file system. Do not import them from client components. */

export type ProductView = {
  slug: string;
  name: string;
  description: string;
  pricePence: number;
  config: RingConfig;
  /** URL of the thumbnail in /public, or null when it has not been generated yet. */
  thumb: string | null;
};

type Row = {
  slug: string;
  nameEn: string;
  nameRu: string;
  descriptionEn: string;
  descriptionRu: string;
  basePricePence: number;
  config: string;
};

function thumbUrl(slug: string): string | null {
  if (!productSlugSchema.safeParse(slug).success) return null;
  const file = path.join(process.cwd(), "public", "thumbs", `${slug}.png`);
  return existsSync(file) ? `/thumbs/${slug}.png` : null;
}

/** A row with a broken config is skipped (and would be logged), never rendered. */
function toView(row: Row, locale: string): ProductView | null {
  let json: unknown;
  try {
    json = JSON.parse(row.config);
  } catch {
    return null;
  }
  const config = ringConfigSchema.safeParse(json);
  if (!config.success) return null;
  const ru = locale === "ru";
  return {
    slug: row.slug,
    name: ru ? row.nameRu : row.nameEn,
    description: ru ? row.descriptionRu : row.descriptionEn,
    pricePence: row.basePricePence,
    config: config.data,
    thumb: thumbUrl(row.slug),
  };
}

export async function loadProducts(locale: string): Promise<ProductView[]> {
  const rows = await getDb().product.findMany({ orderBy: { basePricePence: "asc" } });
  return rows.flatMap((row) => {
    const view = toView(row, locale);
    return view ? [view] : [];
  });
}

export async function loadProduct(slug: string, locale: string): Promise<ProductView | null> {
  if (!productSlugSchema.safeParse(slug).success) return null;
  const row = await getDb().product.findUnique({ where: { slug } });
  return row ? toView(row, locale) : null;
}
