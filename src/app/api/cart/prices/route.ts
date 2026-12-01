import { NextResponse } from "next/server";
import { z } from "zod";
import { CART_LIMITS, productSlugSchema } from "@/features/cart/schema";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

const querySchema = z
  .string()
  .max(CART_LIMITS.maxLines * 81)
  .transform((value) => value.split(",").filter((part) => part.length > 0))
  .pipe(z.array(productSlugSchema).max(CART_LIMITS.maxLines));

/**
 * Fresh database prices (and names) for the ready rings in the cart.
 * The cart only displays them: the server recalculates everything again at checkout (stage 6).
 */
export async function GET(request: Request): Promise<NextResponse> {
  const parsed = querySchema.safeParse(new URL(request.url).searchParams.get("slugs") ?? "");
  if (!parsed.success) return NextResponse.json({ error: "invalid_slugs" }, { status: 400 });
  if (parsed.data.length === 0) return NextResponse.json({ products: {} });

  const rows = await getDb().product.findMany({
    where: { slug: { in: parsed.data } },
    select: { slug: true, nameEn: true, nameRu: true, basePricePence: true },
  });
  const products: Record<string, { pricePence: number; nameEn: string; nameRu: string }> = {};
  for (const row of rows) {
    products[row.slug] = { pricePence: row.basePricePence, nameEn: row.nameEn, nameRu: row.nameRu };
  }
  return NextResponse.json({ products });
}
