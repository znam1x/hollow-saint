import { z } from "zod";
import { ADMIN_ORDERS_PAGE_SIZE, ORDER_STATUSES, type OrderStatus } from "@/lib/constants";

/** Filters and paging of the admin order list, as they travel in the URL. */

export const SEARCH_MAX_LENGTH = 64;
const MAX_PAGE = 100_000;
/** A publicId, an e-mail or the start of one: letters, digits and the characters of an e-mail. No wildcards. */
const SEARCH_PATTERN = /^[A-Za-z0-9@._+-]*$/;

export type OrdersQuery = { status: OrderStatus | null; q: string; page: number };

export const DEFAULT_ORDERS_QUERY: OrdersQuery = { status: null, q: "", page: 1 };

const first = (value: string | string[] | undefined): string | undefined => (Array.isArray(value) ? value[0] : value);

const statusSchema = z.enum(ORDER_STATUSES).nullable().catch(null);
const searchSchema = z.string().trim().max(SEARCH_MAX_LENGTH).regex(SEARCH_PATTERN).catch("");
const pageSchema = z.coerce.number().int().min(1).max(MAX_PAGE).catch(1);

/** Reads `searchParams` of the list page. Anything wrong falls back to the default, nothing throws. */
export function parseOrdersQuery(raw: Record<string, string | string[] | undefined>): OrdersQuery {
  const status = first(raw.status);
  return {
    status: status === undefined || status === "" ? null : statusSchema.parse(status),
    q: searchSchema.parse(first(raw.q) ?? ""),
    page: pageSchema.parse(first(raw.page) ?? "1"),
  };
}

/** The query string for a link ("" for the defaults, otherwise starting with "?"). */
export function ordersQueryString(query: Partial<OrdersQuery>): string {
  const params = new URLSearchParams();
  if (query.status) params.set("status", query.status);
  if (query.q) params.set("q", query.q);
  if (query.page && query.page > 1) params.set("page", String(query.page));
  const text = params.toString();
  return text === "" ? "" : `?${text}`;
}

/** Page count for `total` rows (at least 1). */
export function pageCount(total: number): number {
  return Math.max(1, Math.ceil(total / ADMIN_ORDERS_PAGE_SIZE));
}
