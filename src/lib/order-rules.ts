import type { OrderStatus, OrderType } from "@prisma/client";

export const KITCHEN_NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  PAID: "PREPARING",
  PREPARING: "READY",
  READY: "COMPLETED",
};

export function isValidKitchenTransition(from: OrderStatus, to: OrderStatus): boolean {
  return KITCHEN_NEXT_STATUS[from] === to;
}

export function canTransitionToPaid(currentStatus: OrderStatus): boolean {
  return currentStatus === "PENDING_PAYMENT" || currentStatus === "PAYMENT_FAILED";
}

export function computeOrderTotals(params: {
  items: Array<{ unitPriceCents: number; quantity: number }>;
  type: OrderType;
  merchantTakeawayFeeCents: number;
}): { subtotalCents: number; takeawayFeeCents: number; totalCents: number } {
  const subtotalCents = params.items.reduce(
    (sum, item) => sum + item.unitPriceCents * item.quantity,
    0
  );
  const takeawayFeeCents =
    params.type === "TAKEAWAY" ? Math.max(0, params.merchantTakeawayFeeCents) : 0;
  return {
    subtotalCents,
    takeawayFeeCents,
    totalCents: subtotalCents + takeawayFeeCents,
  };
}
