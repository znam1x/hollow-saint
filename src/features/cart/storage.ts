import { calculatePrice } from "../constructor/pricing";
import { cartLineSchema, CART_LIMITS, type CartLine } from "./schema";
import { lineKey } from "./logic";

/**
 * Reads the saved cart. Never throws: broken JSON, a wrong shape or a bad line gives an empty cart
 * or drops just that line. A custom line gets its size and price recomputed from its config, so a
 * hand-edited price in localStorage cannot survive (it is display-only anyway).
 */
export function parseStoredCart(raw: string | null): CartLine[] {
  if (raw === null || raw.length > 500_000) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  const state = isRecord(data) ? data.state : undefined;
  const list = isRecord(state) ? state.lines : undefined;
  if (!Array.isArray(list)) return [];

  const lines: CartLine[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    if (lines.length >= CART_LIMITS.maxLines) break;
    const parsed = cartLineSchema.safeParse(item);
    if (!parsed.success) continue;
    const line: CartLine =
      parsed.data.kind === "custom"
        ? { ...parsed.data, size: parsed.data.configSnapshot.ukSize, unitPricePence: calculatePrice(parsed.data.configSnapshot) }
        : parsed.data;
    const key = lineKey(line);
    if (seen.has(key)) continue;
    seen.add(key);
    lines.push(line);
  }
  return lines;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
