/** Order state machine (SPEC §5.1). Approval states arrive in P6. */
export const ORDER_STATUSES = [
  "PENDING_PAYMENT",
  "PAYMENT_FAILED",
  "CONFIRMED",
  "PACKED",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
] as const;
export type OrderStatusCode = (typeof ORDER_STATUSES)[number];

const TRANSITIONS: Record<OrderStatusCode, readonly OrderStatusCode[]> = {
  // PENDING_PAYMENT → CANCELLED is not in the SPEC diagram; without it an abandoned order
  // could never release its coupon.
  PENDING_PAYMENT: ["CONFIRMED", "PAYMENT_FAILED", "CANCELLED"],
  PAYMENT_FAILED: ["CONFIRMED", "PAYMENT_FAILED", "CANCELLED"],
  CONFIRMED: ["PACKED", "CANCELLED"],
  PACKED: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["OUT_FOR_DELIVERY"],
  OUT_FOR_DELIVERY: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

export const canTransition = (from: OrderStatusCode, to: OrderStatusCode) =>
  TRANSITIONS[from].includes(to);

const FULFILMENT: OrderStatusCode[] = [
  "CONFIRMED",
  "PACKED",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

/** The single step the admin's "Advance status" button takes, or null. */
export function nextFulfilmentStatus(status: OrderStatusCode): OrderStatusCode | null {
  const i = FULFILMENT.indexOf(status);
  return i >= 0 ? (FULFILMENT[i + 1] ?? null) : null;
}

export const isAwaitingPayment = (s: OrderStatusCode) =>
  s === "PENDING_PAYMENT" || s === "PAYMENT_FAILED";

/** Customers may cancel until the order is packed (FR-ORD-03). */
export const canCustomerCancel = (s: OrderStatusCode) => isAwaitingPayment(s) || s === "CONFIRMED";

export const canAdminCancel = (s: OrderStatusCode) => canTransition(s, "CANCELLED");

/** Invoice available once CONFIRMED (FR-ORD-02). */
export const hasInvoice = (s: OrderStatusCode) => FULFILMENT.includes(s);

export const STATUS_LABELS: Record<OrderStatusCode, string> = {
  PENDING_PAYMENT: "Awaiting payment",
  PAYMENT_FAILED: "Payment failed",
  CONFIRMED: "Confirmed",
  PACKED: "Packed",
  SHIPPED: "Shipped",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};
