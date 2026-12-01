import { ORDER_STATUSES, type OrderStatus } from "@/lib/constants";

/** The four steps shown on the order page, in order. */
export const ORDER_STEPS = ["placed", "processing", "shipped", "delivered"] as const;
export function isOrderStatus(value: string): value is OrderStatus {
  return (ORDER_STATUSES as readonly string[]).includes(value);
}

type StepProgress =
  /** `current` is the index in ORDER_STEPS of the step the order is at. */
  | { kind: "progress"; current: number }
  | { kind: "cancelled" }
  | { kind: "unknown" };

/**
 * Which step an order status belongs to. `pending`, `paid` and `paid_simulated` all mean "placed".
 * A status the code does not know is `unknown` (shown neutrally, never as an error page).
 */
export function stepProgress(status: string): StepProgress {
  switch (status) {
    case "pending":
    case "paid":
    case "paid_simulated":
      return { kind: "progress", current: 0 };
    case "processing":
      return { kind: "progress", current: 1 };
    case "shipped":
      return { kind: "progress", current: 2 };
    case "delivered":
      return { kind: "progress", current: 3 };
    case "cancelled":
      return { kind: "cancelled" };
    default:
      return { kind: "unknown" };
  }
}

/** Dictionary key for a status label: unknown statuses use the neutral "unknown" label. */
export function statusLabelKey(status: string): OrderStatus | "unknown" {
  return isOrderStatus(status) ? status : "unknown";
}
