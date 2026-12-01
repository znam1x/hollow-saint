import { z } from "zod";
import { UK_RING_SIZES } from "@/lib/constants";
import { ringConfigSchema } from "@/lib/schemas/ring-config";

/** Cart limits (the message for each one is in the `cart` dictionary). */
export const CART_LIMITS = { maxLines: 20, maxQuantity: 5 } as const;

export const CART_STORAGE_KEY = "hollow-saint-cart";

const quantitySchema = z.number().int().min(1).max(CART_LIMITS.maxQuantity);
const sizeSchema = z.enum(UK_RING_SIZES);
const pennySchema = z.number().int().min(0).max(100_000_000);

const PRODUCT_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const productSlugSchema = z.string().min(1).max(80).regex(PRODUCT_SLUG_PATTERN);

/** A ready-made ring. The price shown comes from the database; `pricePenceSeen` is the last one the buyer saw. */
const readyLineSchema = z.object({
  kind: z.literal("ready"),
  productSlug: productSlugSchema,
  size: sizeSchema,
  quantity: quantitySchema,
  pricePenceSeen: pennySchema,
});

/** A ring made in the constructor: the whole config is a snapshot. */
const customLineSchema = z.object({
  kind: z.literal("custom"),
  configSnapshot: ringConfigSchema,
  size: sizeSchema,
  quantity: quantitySchema,
  unitPricePence: pennySchema,
});

export const cartLineSchema = z.discriminatedUnion("kind", [readyLineSchema, customLineSchema]);

export type ReadyLine = z.infer<typeof readyLineSchema>;
export type CustomLine = z.infer<typeof customLineSchema>;
export type CartLine = z.infer<typeof cartLineSchema>;
