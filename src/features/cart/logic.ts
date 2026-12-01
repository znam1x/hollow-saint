import { vatPortion } from "@/lib/money";
import type { RingConfig } from "@/lib/schemas/ring-config";
import { calculatePrice } from "../constructor/pricing";
import { CART_LIMITS, type CartLine, type CustomLine, type ReadyLine } from "./schema";

/** Pure cart logic: no React, no storage. Prices here are for display only (the server recomputes them in stage 6). */

export type AddStatus = "added" | "merged" | "max_lines" | "max_quantity";
type AddResult = { lines: CartLine[]; status: AddStatus };

/** Two lines with the same key are the same ring and are merged. */
export function lineKey(line: CartLine): string {
  return line.kind === "ready"
    ? `r:${line.productSlug}:${line.size}`
    : `c:${JSON.stringify(line.configSnapshot)}`;
}

export function makeReadyLine(productSlug: string, size: ReadyLine["size"], quantity: number, pricePenceSeen: number): ReadyLine {
  return { kind: "ready", productSlug, size, quantity, pricePenceSeen };
}

/** The custom line takes its size and its price from the config, so they can never disagree with it. */
export function makeCustomLine(config: RingConfig, quantity = 1): CustomLine {
  return { kind: "custom", configSnapshot: config, size: config.ukSize, quantity, unitPricePence: calculatePrice(config) };
}

export function clampQuantity(quantity: number): number {
  if (!Number.isFinite(quantity)) return 1;
  return Math.min(CART_LIMITS.maxQuantity, Math.max(1, Math.trunc(quantity)));
}

export function addLine(lines: readonly CartLine[], line: CartLine): AddResult {
  const key = lineKey(line);
  const index = lines.findIndex((item) => lineKey(item) === key);
  if (index === -1) {
    if (lines.length >= CART_LIMITS.maxLines) return { lines: [...lines], status: "max_lines" };
    return { lines: [...lines, { ...line, quantity: clampQuantity(line.quantity) }], status: "added" };
  }
  const existing = lines[index];
  if (!existing) return { lines: [...lines], status: "max_lines" };
  const wanted = existing.quantity + line.quantity;
  const quantity = clampQuantity(wanted);
  const next = lines.map((item, i) => (i === index ? { ...item, quantity } : item));
  return { lines: next, status: wanted > CART_LIMITS.maxQuantity ? "max_quantity" : "merged" };
}

export function setLineQuantity(lines: readonly CartLine[], key: string, quantity: number): CartLine[] {
  return lines.map((line) => (lineKey(line) === key ? { ...line, quantity: clampQuantity(quantity) } : line));
}

export function removeLine(lines: readonly CartLine[], key: string): CartLine[] {
  return lines.filter((line) => lineKey(line) !== key);
}

export function countPieces(lines: readonly CartLine[]): number {
  return lines.reduce((sum, line) => sum + line.quantity, 0);
}

/** Price of one piece: the fresh database price for a ready ring (when known), otherwise the last seen one. */
export function unitPrice(line: CartLine, freshPrices: Readonly<Record<string, number>> = {}): number {
  if (line.kind === "custom") return line.unitPricePence;
  return freshPrices[line.productSlug] ?? line.pricePenceSeen;
}

type CartTotals = { pieces: number; sumPence: number; vatPence: number; totalPence: number };

/** Prices already include VAT: `sum` is the total, `vat` is the part of it that is VAT. There is no delivery. */
export function cartTotals(lines: readonly CartLine[], freshPrices: Readonly<Record<string, number>> = {}, skipSlugs: readonly string[] = []): CartTotals {
  let sum = 0;
  for (const line of lines) {
    if (line.kind === "ready" && skipSlugs.includes(line.productSlug)) continue;
    sum += unitPrice(line, freshPrices) * line.quantity;
  }
  return { pieces: countPieces(lines), sumPence: sum, vatPence: vatPortion(sum), totalPence: sum };
}

/** Slugs of ready rings whose fresh price differs from the one the buyer saw. */
export function changedPrices(lines: readonly CartLine[], freshPrices: Readonly<Record<string, number>>): string[] {
  const changed = new Set<string>();
  for (const line of lines) {
    if (line.kind !== "ready") continue;
    const fresh = freshPrices[line.productSlug];
    if (fresh !== undefined && fresh !== line.pricePenceSeen) changed.add(line.productSlug);
  }
  return [...changed];
}
