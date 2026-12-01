import {
  FREE_STANDARD_SHIPPING_FROM_PENCE,
  SHIPPING_METHODS,
  type ShippingMethodId,
} from "@/lib/constants";
import { vatPortion } from "@/lib/money";

/** Pure shipping and totals maths. The browser uses it to display, the server to decide. */

/** Standard is free from the threshold; Express always costs its price. */
export function shippingPence(method: ShippingMethodId, itemsPence: number): number {
  if (method === "standard" && itemsPence >= FREE_STANDARD_SHIPPING_FROM_PENCE) return 0;
  return SHIPPING_METHODS[method].pence;
}

export type OrderTotals = {
  /** Items only (VAT included). */
  subtotalPence: number;
  shippingPence: number;
  freeShipping: boolean;
  /** To pay: items + shipping. */
  totalPence: number;
  /** The VAT part of the total (all prices include VAT, shipping too). */
  vatPence: number;
};

export function orderTotals(itemsPence: number, method: ShippingMethodId): OrderTotals {
  const shipping = shippingPence(method, itemsPence);
  const total = itemsPence + shipping;
  return {
    subtotalPence: itemsPence,
    shippingPence: shipping,
    freeShipping: method === "standard" && shipping === 0,
    totalPence: total,
    vatPence: vatPortion(total),
  };
}
