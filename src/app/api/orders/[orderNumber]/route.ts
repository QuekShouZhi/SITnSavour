import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { canAccessOrder, getCurrentUser, requireMerchantAccess } from "@/lib/auth";
import { getStripe } from "@/lib/stripe";
import { markOrderPaid } from "@/lib/payments";
import { isValidKitchenTransition } from "@/lib/order-rules";

const updateStatusSchema = z.object({
  status: z.enum(["PREPARING", "READY", "COMPLETED"]),
});

export async function GET(
  req: Request,
  context: { params: Promise<{ orderNumber: string }> }
) {
  try {
    const { orderNumber } = await context.params;
    const { searchParams } = new URL(req.url);
    const guestToken = searchParams.get("token") || req.headers.get("x-order-token");
    const user = await getCurrentUser();

    let order = await prisma.order.findUnique({
      where: { orderNumber },
      include: {
        merchant: { include: { outlet: true } },
        items: true,
        payments: { orderBy: { createdAt: "desc" } },
      },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (!canAccessOrder(order, user, guestToken)) {
      return NextResponse.json(
        { error: user ? "Forbidden" : "Authentication or valid order access token required" },
        { status: user ? 403 : 401 }
      );
    }

    // Server-side Stripe verification backup (shared idempotent markOrderPaid with amount & currency checks)
    if (order.status === "PENDING_PAYMENT" || order.status === "PAYMENT_FAILED") {
      const pendingStripePayment = order.payments.find(
        (p) => p.method === "STRIPE" && p.status === "PENDING" && p.stripeCheckoutSessionId
      );
      const stripe = getStripe();

      if (pendingStripePayment?.stripeCheckoutSessionId && stripe) {
        try {
          const session = await stripe.checkout.sessions.retrieve(
            pendingStripePayment.stripeCheckoutSessionId
          );

          if (session.payment_status === "paid") {
            let cardBrand: string | null = null;
            let cardLast4: string | null = null;
            const paymentIntentId =
              typeof session.payment_intent === "string" ? session.payment_intent : null;

            if (paymentIntentId) {
              try {
                const pi = await stripe.paymentIntents.retrieve(paymentIntentId, {
                  expand: ["latest_charge"],
                });
                const charge = pi.latest_charge as Stripe.Charge | null;
                cardBrand = charge?.payment_method_details?.card?.brand ?? null;
                cardLast4 = charge?.payment_method_details?.card?.last4 ?? null;
              } catch {
                // Non-fatal
              }
            }

            await markOrderPaid({
              orderId: order.id,
              paymentId: pendingStripePayment.id,
              provider: "STRIPE",
              externalEventId: `stripe_sync_${session.id}`,
              eventType: "checkout.session.verified_sync",
              payload: { sessionId: session.id, payment_status: session.payment_status },
              verifiedAmountCents: session.amount_total,
              verifiedCurrency: session.currency,
              stripePaymentIntentId: paymentIntentId,
              cardBrand,
              cardLast4,
            });

            order = await prisma.order.findUnique({
              where: { orderNumber },
              include: {
                merchant: { include: { outlet: true } },
                items: true,
                payments: { orderBy: { createdAt: "desc" } },
              },
            });
          }
        } catch (syncErr) {
          console.error(
            "Stripe session sync error:",
            syncErr instanceof Error ? syncErr.message : syncErr
          );
        }
      }
    }

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const { guestAccessToken: _redacted, ...safeOrder } = order;
    void _redacted;
    return NextResponse.json({ order: safeOrder });
  } catch (err) {
    console.error("GET /api/orders/[orderNumber] error:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Failed to load order" }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ orderNumber: string }> }
) {
  try {
    const { orderNumber } = await context.params;
    const body = await req.json();
    const parsed = updateStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid status. Allowed targets: PREPARING, READY, COMPLETED." },
        { status: 400 }
      );
    }

    const existing = await prisma.order.findUnique({
      where: { orderNumber },
      select: { id: true, merchantId: true, status: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const auth = await requireMerchantAccess(existing.merchantId);
    if (auth.error) return auth.error;

    if (!isValidKitchenTransition(existing.status, parsed.data.status)) {
      return NextResponse.json(
        {
          error: `Invalid transition from ${existing.status} to ${parsed.data.status}.`,
        },
        { status: 400 }
      );
    }

    const order = await prisma.$transaction(async (tx) => {
      // Atomic conditional update prevents duplicate audit events if two tablets tap simultaneously
      const result = await tx.order.updateMany({
        where: { id: existing.id, status: existing.status },
        data: { status: parsed.data.status },
      });

      if (result.count === 0) {
        return null;
      }

      await tx.orderStatusEvent.create({
        data: {
          orderId: existing.id,
          fromStatus: existing.status,
          toStatus: parsed.data.status,
          changedByUserId: auth.user.id,
        },
      });

      return tx.order.findUnique({
        where: { id: existing.id },
        include: {
          merchant: { include: { outlet: true } },
          items: true,
        },
      });
    });

    if (!order) {
      return NextResponse.json(
        { error: "Order status was already updated by another staff member." },
        { status: 409 }
      );
    }

    const { guestAccessToken: _redacted, ...safeOrder } = order;
    void _redacted;
    return NextResponse.json({ order: safeOrder });
  } catch (err) {
    console.error("PATCH /api/orders/[orderNumber] error:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Failed to update order status" }, { status: 500 });
  }
}
