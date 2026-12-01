import { ORDER_STATUSES, ORDER_TRANSITIONS, type OrderStatus } from "@/lib/constants";

export function isOrderStatus(value: string): value is OrderStatus {
  return (ORDER_STATUSES as readonly string[]).includes(value);
}

/** The statuses an order may move to from `from`. An unknown stored status has no way out. */
export function allowedTransitions(from: string): readonly OrderStatus[] {
  return isOrderStatus(from) ? ORDER_TRANSITIONS[from] : [];
}

/** The one rule the server applies to every status change, whatever the browser sent. */
export function canTransition(from: string, to: string): boolean {
  return (allowedTransitions(from) as readonly string[]).includes(to);
}
