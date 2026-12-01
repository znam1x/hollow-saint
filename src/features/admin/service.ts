import type { Prisma, PrismaClient } from "@prisma/client";
import { ADMIN_ORDERS_PAGE_SIZE, type OrderStatus } from "@/lib/constants";
import { logger } from "@/lib/logger";
import { ringConfigSchema, type RingConfig } from "@/lib/schemas/ring-config";
import { isPublicId } from "@/features/checkout/publicId";
import { pageCount, type OrdersQuery } from "./ordersQuery";
import { canTransition } from "./transitions";

/** Admin data access. No Next.js here: the callers (pages, actions) check the session first. */

type OrderRow = { publicId: string; createdAt: string; email: string; totalPence: number; status: string };
export type OrdersPage = { rows: OrderRow[]; total: number; page: number; pages: number };

/** The WHERE of the list: a status and/or the start of a publicId or e-mail. Never a "contains" scan. */
function ordersWhere(query: OrdersQuery): Prisma.OrderWhereInput {
  const where: Prisma.OrderWhereInput = {};
  if (query.status) where.status = query.status;
  if (query.q) {
    // The order number is shown with dashes, so "ABCD-EF" finds "ABCDEF...".
    const idPrefix = query.q.replace(/-/g, "").toUpperCase();
    where.OR = [
      ...(idPrefix ? [{ publicId: { startsWith: idPrefix } }] : []),
      { email: { startsWith: query.q.toLowerCase() } },
    ];
  }
  return where;
}

export async function listOrders(db: PrismaClient, query: OrdersQuery): Promise<OrdersPage> {
  const where = ordersWhere(query);
  const total = await db.order.count({ where });
  const pages = pageCount(total);
  const page = Math.min(query.page, pages);
  const rows = await db.order.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * ADMIN_ORDERS_PAGE_SIZE,
    take: ADMIN_ORDERS_PAGE_SIZE,
    select: { publicId: true, createdAt: true, email: true, totalPence: true, status: true },
  });
  return {
    rows: rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })),
    total,
    page,
    pages,
  };
}

type AdminOrderItem = {
  nameEn: string | null;
  nameRu: string | null;
  size: string;
  quantity: number;
  unitPricePence: number;
  config: RingConfig | null;
  custom: boolean;
};

type AdminOrder = {
  publicId: string;
  createdAt: string;
  status: string;
  email: string;
  name: string;
  address: { line1: string; line2: string | null; city: string; postcode: string; country: string };
  shippingMethod: string;
  subtotalPence: number;
  shippingPence: number;
  totalPence: number;
  items: AdminOrderItem[];
  events: { id: string; from: string; to: string; createdAt: string }[];
};

function readConfig(json: string): RingConfig | null {
  try {
    const parsed = ringConfigSchema.safeParse(JSON.parse(json));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function getAdminOrder(db: PrismaClient, rawId: string): Promise<AdminOrder | null> {
  if (!isPublicId(rawId)) return null;
  const order = await db.order.findUnique({
    where: { publicId: rawId },
    include: {
      items: { orderBy: { id: "asc" } },
      events: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
    },
  });
  if (!order) return null;
  return {
    publicId: order.publicId,
    createdAt: order.createdAt.toISOString(),
    status: order.status,
    email: order.email,
    name: order.name,
    address: {
      line1: order.addressLine1,
      line2: order.addressLine2,
      city: order.city,
      postcode: order.postcode,
      country: order.country,
    },
    shippingMethod: order.shippingMethod,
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
    events: order.events.map((event) => ({
      id: event.id,
      from: event.from,
      to: event.to,
      createdAt: event.createdAt.toISOString(),
    })),
  };
}

type ChangeStatusResult =
  | { ok: true; from: string; to: OrderStatus }
  | { ok: false; code: "not_found" | "invalid_transition" | "conflict" };

/**
 * Moves an order to `to` if the rule allows it. The status is written with a conditional update
 * (`WHERE status = <what we read>`), so two admins pressing at once cannot both win: the loser
 * gets "conflict" and nothing is written. The StatusEvent row is created in the SAME transaction.
 */
export async function changeOrderStatus(db: PrismaClient, rawId: string, to: string): Promise<ChangeStatusResult> {
  if (!isPublicId(rawId)) return { ok: false, code: "not_found" };
  const result = await db.$transaction(async (tx): Promise<ChangeStatusResult> => {
    const order = await tx.order.findUnique({ where: { publicId: rawId }, select: { id: true, status: true } });
    if (!order) return { ok: false, code: "not_found" };
    if (!canTransition(order.status, to)) return { ok: false, code: "invalid_transition" };
    const updated = await tx.order.updateMany({
      where: { id: order.id, status: order.status },
      data: { status: to },
    });
    if (updated.count !== 1) return { ok: false, code: "conflict" };
    await tx.statusEvent.create({ data: { orderId: order.id, from: order.status, to } });
    return { ok: true, from: order.status, to: to as OrderStatus };
  });
  if (result.ok) logger.info("admin status change", { publicId: rawId, from: result.from, to: result.to });
  return result;
}
