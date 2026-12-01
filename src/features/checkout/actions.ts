"use server";

import { getDb } from "@/lib/db";
import { logger } from "@/lib/logger";
import {
  fieldErrorsOf,
  placeOrderRequestSchema,
  quoteRequestSchema,
} from "./schema";
import { createOrder, quoteOrder, type PlaceOrderResult, type QuoteResult } from "./service";

/**
 * Server Actions of the checkout. The argument is `unknown` on purpose: whatever the browser
 * sends is parsed by Zod here, and nothing else is trusted. (Next.js also checks the Origin header.)
 */

type QuoteActionResult = QuoteResult | { ok: false; code: "invalid_input" | "server_error" };

type PlaceOrderActionResult =
  | PlaceOrderResult
  | { ok: false; code: "invalid_input"; fieldErrors: Record<string, string> }
  | { ok: false; code: "server_error" };

export async function quoteAction(raw: unknown): Promise<QuoteActionResult> {
  const parsed = quoteRequestSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, code: "invalid_input" };
  try {
    return await quoteOrder(getDb(), parsed.data);
  } catch (error) {
    logger.error("quote failed", { message: error instanceof Error ? error.message : "unknown" });
    return { ok: false, code: "server_error" };
  }
}

export async function placeOrderAction(raw: unknown): Promise<PlaceOrderActionResult> {
  const parsed = placeOrderRequestSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, code: "invalid_input", fieldErrors: fieldErrorsOf(parsed.error) };
  try {
    return await createOrder(getDb(), parsed.data);
  } catch (error) {
    // Only the error text is logged, never the request (it holds the email and the address).
    logger.error("order failed", { message: error instanceof Error ? error.message : "unknown" });
    return { ok: false, code: "server_error" };
  }
}
