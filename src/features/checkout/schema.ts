import { z } from "zod";
import { LOCALES, ORDER_MAX_LINES, ORDER_MAX_QUANTITY, SHIPPING_METHOD_IDS, UK_RING_SIZES } from "@/lib/constants";
import { ringConfigSchema } from "@/lib/schemas/ring-config";
import { productSlugSchema } from "../cart/schema";

/**
 * Everything the browser sends at checkout is validated with these schemas ON THE SERVER.
 * Error messages are short codes: the form maps each code to a sentence from the dictionary
 * (`checkout.errors.<code>`), so the same codes work in English and in Russian.
 * Prices are not part of any request schema on purpose: a price sent by the browser is dropped.
 */

/** UK postcode (the GOV.UK pattern, case-insensitive, with or without the space). Format only, no lookup. */
export const UK_POSTCODE_PATTERN =
  /^(GIR ?0AA|[A-PR-UWYZ]([0-9]{1,2}|([A-HK-Y][0-9]([0-9ABEHMNPRV-Y])?)|[0-9][A-HJKPS-UW]) ?[0-9][ABD-HJLNP-UW-Z]{2})$/i;

/** "sw1a1aa" -> "SW1A 1AA". Returns the trimmed upper-case input when it is not a postcode. */
export function normalizePostcode(value: string): string {
  const compact = value.replace(/\s+/g, "").toUpperCase();
  if (!UK_POSTCODE_PATTERN.test(compact)) return value.trim().toUpperCase();
  return `${compact.slice(0, -3)} ${compact.slice(-3)}`;
}

const NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M} .'’-]*$/u;
const CITY_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M} .'’-]*$/u;
const ADDRESS_LINE_PATTERN = /^[\p{L}\p{M}\p{N} .,'’#&/()-]+$/u;

const LIMITS = { name: 80, email: 254, line: 100, city: 60 } as const;

const trimmed = z.string({ error: "required" }).trim();

const nameSchema = trimmed
  .min(1, { error: "required" })
  .min(2, { error: "name_short" })
  .max(LIMITS.name, { error: "name_long" })
  .regex(NAME_PATTERN, { error: "name_chars" });

export const emailSchema = trimmed
  .min(1, { error: "required" })
  .max(LIMITS.email, { error: "email_long" })
  .pipe(z.email({ error: "email_invalid" }))
  .transform((value) => value.toLowerCase());

const addressLine1Schema = trimmed
  .min(1, { error: "required" })
  .max(LIMITS.line, { error: "line_long" })
  .regex(ADDRESS_LINE_PATTERN, { error: "line_chars" });

/** Line 2 is optional: an empty string is fine. */
const addressLine2Schema = z
  .string({ error: "line_chars" })
  .trim()
  .max(LIMITS.line, { error: "line_long" })
  .refine((value) => value === "" || ADDRESS_LINE_PATTERN.test(value), { error: "line_chars" });

const citySchema = trimmed
  .min(1, { error: "required" })
  .max(LIMITS.city, { error: "city_long" })
  .regex(CITY_PATTERN, { error: "city_chars" });

export const postcodeSchema = trimmed
  .min(1, { error: "required" })
  .max(10, { error: "postcode_invalid" })
  .refine((value) => UK_POSTCODE_PATTERN.test(value.replace(/\s+/g, "")), { error: "postcode_invalid" })
  .transform(normalizePostcode);

const shippingMethodSchema = z.enum(SHIPPING_METHOD_IDS, { error: "shipping_invalid" });

/** Steps 1 and 2 of the checkout form (contact, address, delivery, consent). */
export const checkoutFormSchema = z.object({
  contact: z.object({ name: nameSchema, email: emailSchema }),
  address: z.object({
    line1: addressLine1Schema,
    line2: addressLine2Schema,
    city: citySchema,
    postcode: postcodeSchema,
  }),
  shippingMethod: shippingMethodSchema,
  consent: z.literal(true, { error: "consent_required" }),
});
export type CheckoutForm = z.output<typeof checkoutFormSchema>;

const quantitySchema = z.number({ error: "invalid_cart" }).int().min(1).max(ORDER_MAX_QUANTITY);

/** A ring in the order request: what was chosen, never what it costs. */
const requestLineSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("ready"),
    productSlug: productSlugSchema,
    size: z.enum(UK_RING_SIZES),
    quantity: quantitySchema,
  }),
  z.object({
    kind: z.literal("custom"),
    configSnapshot: ringConfigSchema,
    quantity: quantitySchema,
  }),
]);
export type RequestLine = z.infer<typeof requestLineSchema>;

const linesSchema = z
  .array(requestLineSchema, { error: "invalid_cart" })
  .min(1, { error: "cart_empty" })
  .max(ORDER_MAX_LINES, { error: "too_many_lines" });

/** Key that tells two lines are the same ring (used to refuse duplicate lines). */
function requestLineKey(line: RequestLine): string {
  return line.kind === "ready" ? `r:${line.productSlug}:${line.size}` : `c:${JSON.stringify(line.configSnapshot)}`;
}

const uniqueLines = linesSchema.refine(
  (lines) => new Set(lines.map(requestLineKey)).size === lines.length,
  { error: "duplicate_lines" },
);

export const quoteRequestSchema = z.object({
  lines: uniqueLines,
  shippingMethod: shippingMethodSchema,
});
export type QuoteRequest = z.infer<typeof quoteRequestSchema>;

export const placeOrderRequestSchema = z.object({
  /** Random key of one checkout attempt (made in the browser). The same key never creates a second order. */
  idempotencyKey: z.uuid({ error: "invalid_key" }),
  locale: z.enum(LOCALES),
  lines: uniqueLines,
  contact: checkoutFormSchema.shape.contact,
  address: checkoutFormSchema.shape.address,
  shippingMethod: shippingMethodSchema,
  consent: checkoutFormSchema.shape.consent,
  /** The total the buyer agreed to. If the server computes another one, no order is created. */
  expectedTotalPence: z.number({ error: "invalid_total" }).int().min(0).max(100_000_000),
});
export type PlaceOrderRequest = z.infer<typeof placeOrderRequestSchema>;

/** Flattens Zod issues into `{ "contact.email": "email_invalid" }` (the first issue of each field wins). */
export function fieldErrorsOf(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const path = issue.path.map(String).join(".");
    const key = path === "" ? "form" : path;
    if (!(key in errors)) errors[key] = issue.message;
  }
  return errors;
}
