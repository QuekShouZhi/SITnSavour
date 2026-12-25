import type { PaymentMethod } from "@prisma/client";
import { prisma } from "./prisma";

export interface MarkOrderPaidParams {
  orderId: string;
  paymentId: string;
  provider: PaymentMethod;
  externalEventId: string;
  eventType: string;
  payload: unknown;
  verifiedAmountCents?: number | null;
  verifiedCurrency?: string | null;
  stripePaymentIntentId?: string | null;
  cardBrand?: string | null;
  cardLast4?: string | null;
}

export interface MarkOrderPaidResult {
  markedPaid: boolean;
  reason?: string;
}

/**
 * Shared idempotent payment confirmation used by:
 * - Stripe webhook (checkout.session.completed, checkout.session.async_payment_succeeded)
 * - Server-side Stripe session check in GET /api/orders/[orderNumber]
 * - NETS QR S2S webhook stream & NETS QR Query confirmation
 *
 * Guarantees:
 * 1. Verifies amount & currency match the order whenever provided by the payment provider.
 * 2. Only transitions an order from PENDING_PAYMENT or PAYMENT_FAILED -> PAID (never backwards).
 * 3. Logs PaymentEvent idempotently by externalEventId and records OrderStatusEvent on transition.
 */
export async function markOrderPaid(
  params: MarkOrderPaidParams
): Promise<MarkOrderPaidResult> {
  const order = await prisma.order.findUnique({
    where: { id: params.orderId },
    select: { id: true, status: true, totalCents: true, currency: true },
  });

  if (!order) {
    return { markedPaid: false, reason: "order_not_found" };
  }

  if (
    params.verifiedAmountCents !== undefined &&
    params.verifiedAmountCents !== null &&
    params.verifiedAmountCents !== order.totalCents
  ) {
    console.error("Payment amount mismatch", {
      orderId: order.id,
      expectedCents: order.totalCents,
      receivedCents: params.verifiedAmountCents,
      provider: params.provider,
    });
    return { markedPaid: false, reason: "amount_mismatch" };
  }

  if (
    params.verifiedCurrency &&
    params.verifiedCurrency.toUpperCase() !== order.currency.toUpperCase()
  ) {
    console.error("Payment currency mismatch", {
      orderId: order.id,
      expectedCurrency: order.currency,
      receivedCurrency: params.verifiedCurrency,
      provider: params.provider,
    });
    return { markedPaid: false, reason: "currency_mismatch" };
  }

  let transitioned = false;

  await prisma.$transaction(async (tx) => {
    // Only stamp paidAt once — never overwrite an already-SUCCEEDED payment
    await tx.payment.updateMany({
      where: { id: params.paymentId, status: { not: "SUCCEEDED" } },
      data: {
        status: "SUCCEEDED",
        ...(params.stripePaymentIntentId ? { stripePaymentIntentId: params.stripePaymentIntentId } : {}),
        ...(params.cardBrand !== undefined ? { cardBrand: params.cardBrand } : {}),
        ...(params.cardLast4 !== undefined ? { cardLast4: params.cardLast4 } : {}),
        paidAt: new Date(),
      },
    });

    // Only move forward from PENDING_PAYMENT or PAYMENT_FAILED -> PAID (never backwards!)
    const updatedOrder = await tx.order.updateMany({
      where: {
        id: order.id,
        status: { in: ["PENDING_PAYMENT", "PAYMENT_FAILED"] },
      },
      data: { status: "PAID" },
    });

    if (updatedOrder.count > 0) {
      transitioned = true;
      await tx.orderStatusEvent.create({
        data: {
          orderId: order.id,
          fromStatus: order.status,
          toStatus: "PAID",
          changedByUserId: null,
        },
      });
    }

    await tx.paymentEvent.upsert({
      where: { externalEventId: params.externalEventId },
      update: {},
      create: {
        provider: params.provider,
        externalEventId: params.externalEventId,
        type: params.eventType,
        payload: JSON.parse(JSON.stringify(params.payload ?? {})),
        processedAt: new Date(),
        paymentId: params.paymentId,
      },
    });
  });

  return {
    markedPaid: true,
    reason: transitioned ? "transitioned_to_paid" : "already_paid_or_later_status",
  };
}

export async function markPaymentFailed(params: {
  orderId: string;
  paymentId: string;
  provider: PaymentMethod;
  externalEventId: string;
  eventType: string;
  payload: unknown;
  failureCode?: string | null;
  failureMessage?: string | null;
}) {
  await prisma.$transaction(async (tx) => {
    await tx.payment.updateMany({
      where: { id: params.paymentId, status: { not: "SUCCEEDED" } },
      data: {
        status: "FAILED",
        failureCode: params.failureCode ?? null,
        failureMessage: params.failureMessage ?? "Payment failed",
      },
    });

    await tx.order.updateMany({
      where: { id: params.orderId, status: "PENDING_PAYMENT" },
      data: { status: "PAYMENT_FAILED" },
    });

    await tx.paymentEvent.upsert({
      where: { externalEventId: params.externalEventId },
      update: {},
      create: {
        provider: params.provider,
        externalEventId: params.externalEventId,
        type: params.eventType,
        payload: JSON.parse(JSON.stringify(params.payload ?? {})),
        processedAt: new Date(),
        paymentId: params.paymentId,
      },
    });
  });
}
