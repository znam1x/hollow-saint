import { Prisma, type PrismaClient } from "@prisma/client";
import {
  ORDER_STATUS_AFTER_DEMO_PAYMENT,
  SHIPPING_COUNTRY,
  SHIPPING_METHOD_IDS,
  type ShippingMethodId,
} from "@/lib/constants";
import { logger } from "@/lib/logger";
import { ringConfigSchema, type RingConfig } from "@/lib/schemas/ring-config";
import { priceLines, readySlugs } from "./pricing";
import { generatePublicId, isPublicId } from "./publicId";
import type { PlaceOrderRequest, QuoteRequest } from "./schema";
import { orderTotals, type OrderTotals } from "./shipping";

/**
 * Order service: no Next.js here, only Prisma. Server Actions (actions.ts) call it with validated input.
 * Tests run it against a real temporary SQLite database.
 */

type Quote = OrderTotals;

export type QuoteResult = { ok: true; quote: Quote } | { ok: false; code: "unavailable"; slugs: string[] };

export type PlaceOrderResult =
  | { ok: true; publicId: string; duplicate: boolean }
  | { ok: false; code: "prices_changed"; quote: Quote }
  | { ok: false; code: "unavailable"; slugs: string[] };

/** Fresh server-side quote for a cart + shipping method (nothing is written). */
export async function quoteOrder(db: PrismaClient, request: QuoteRequest): Promise<QuoteResult> {
  const products = await db.product.findMany({ where: { slug: { in: readySlugs(request.lines) } } });
  const priced = priceLines(request.lines, products);
  if (!priced.ok) return priced;
  return { ok: true, quote: orderTotals(priced.itemsPence, request.shippingMethod) };
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

/**
 * Creates the order in ONE transaction: the prices are recomputed from the database and from
 * `calculatePrice` inside it, compared with the total the buyer agreed to, and only then written.
 *
 * Double submit: the browser sends the same `idempotencyKey` every time for one checkout attempt.
 * 1. an order with this key already exists -> return it (`duplicate: true`), write nothing;
 * 2. two requests race -> the UNIQUE index on `Order.idempotencyKey` lets one transaction win,
 *    the other one fails with P2002 and returns the winner's order.
 */
export async function createOrder(db: PrismaClient, request: PlaceOrderRequest): Promise<PlaceOrderResult> {
  const existing = await db.order.findUnique({
    where: { idempotencyKey: request.idempotencyKey },
    select: { publicId: true },
  });
  if (existing) return { ok: true, publicId: existing.publicId, duplicate: true };

  try {
    const result = await db.$transaction(async (tx): Promise<PlaceOrderResult> => {
      const products = await tx.product.findMany({ where: { slug: { in: readySlugs(request.lines) } } });
      const priced = priceLines(request.lines, products);
      if (!priced.ok) return priced;

      const totals = orderTotals(priced.itemsPence, request.shippingMethod);
      if (totals.totalPence !== request.expectedTotalPence) {
        return { ok: false, code: "prices_changed", quote: totals };
      }

      const publicId = generatePublicId();
      await tx.order.create({
        data: {
          publicId,
          idempotencyKey: request.idempotencyKey,
          email: request.contact.email,
          name: request.contact.name,
          status: ORDER_STATUS_AFTER_DEMO_PAYMENT,
          subtotalPence: totals.subtotalPence,
          shippingPence: totals.shippingPence,
          shippingMethod: request.shippingMethod,
          totalPence: totals.totalPence,
          addressLine1: request.address.line1,
          addressLine2: request.address.line2,
          city: request.address.city,
          postcode: request.address.postcode,
          country: SHIPPING_COUNTRY,
          items: {
            create: priced.items.map((item) => ({
              productId: item.productId,
              nameEn: item.nameEn,
              nameRu: item.nameRu,
              size: item.size,
              quantity: item.quantity,
              unitPricePence: item.unitPricePence,
              configSnapshot: item.configSnapshot,
            })),
          },
        },
      });
      return { ok: true, publicId, duplicate: false };
    });

    if (result.ok) {
      // No email, name or address in the log: only the public id and the amount.
      logger.info("order created", { publicId: result.publicId, totalPence: request.expectedTotalPence });
    }
    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      const winner = await db.order.findUnique({
        where: { idempotencyKey: request.idempotencyKey },
        select: { publicId: true },
      });
      if (winner) return { ok: true, publicId: winner.publicId, duplicate: true };
    }
    throw error;
  }
}

export type OrderViewItem = {
  nameEn: string | null;
  nameRu: string | null;
  size: string;
  quantity: number;
  unitPricePence: number;
  /** The ring's parameters; null when the stored snapshot cannot be read. */
  config: RingConfig | null;
  /** True for a ring made in the constructor (it has no product name). */
  custom: boolean;
};

export type OrderView = {
  publicId: string;
  createdAt: string;
  status: string;
  shippingMethod: ShippingMethodId | null;
  items: OrderViewItem[];
  subtotalPence: number;
  shippingPence: number;
  totalPence: number;
};

function readConfig(json: string): RingConfig | null {
  try {
    const parsed = ringConfigSchema.safeParse(JSON.parse(json));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * The order page data. A malformed id and an id that matches nothing give the SAME answer (null),
 * so the page cannot tell anyone whether an order exists. Email and address are never returned:
 * the link is the only key, so it shows what is needed to follow the order, not personal data.
 */
export async function getOrderView(db: PrismaClient, rawId: string): Promise<OrderView | null> {
  if (!isPublicId(rawId)) return null;
  const order = await db.order.findUnique({
    where: { publicId: rawId },
    select: {
      publicId: true,
      createdAt: true,
      status: true,
      shippingMethod: true,
      subtotalPence: true,
      shippingPence: true,
      totalPence: true,
      items: {
        orderBy: { id: "asc" },
        select: { productId: true, nameEn: true, nameRu: true, size: true, quantity: true, unitPricePence: true, configSnapshot: true },
      },
    },
  });
  if (!order) return null;
  const method = (SHIPPING_METHOD_IDS as readonly string[]).includes(order.shippingMethod)
    ? (order.shippingMethod as ShippingMethodId)
    : null;
  return {
    publicId: order.publicId,
    createdAt: order.createdAt.toISOString(),
    status: order.status,
    shippingMethod: method,
    subtotalPence: order.subtotalPence,
    shippingPence: order.shippingPence,
    totalPence: order.totalPence,
    items: order.items.map((item) => ({
      nameEn: item.nameEn,
      nameRu: item.nameRu,
      size: item.size,
      quantity: item.quantity,
      unitPricePence: item.unitPricePence,
      config: readConfig(item.configSnapshot),
      custom: item.productId === null && item.nameEn === null,
    })),
  };
}
