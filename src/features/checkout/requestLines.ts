import type { CartLine } from "../cart/schema";
import type { RequestLine } from "./schema";

/**
 * Cart -> order request. Only WHAT was chosen goes to the server: prices from the cart
 * (`pricePenceSeen`, `unitPricePence`) are deliberately left out.
 */
export function toRequestLines(lines: readonly CartLine[]): RequestLine[] {
  return lines.map((line): RequestLine =>
    line.kind === "ready"
      ? { kind: "ready", productSlug: line.productSlug, size: line.size, quantity: line.quantity }
      : { kind: "custom", configSnapshot: line.configSnapshot, quantity: line.quantity },
  );
}
