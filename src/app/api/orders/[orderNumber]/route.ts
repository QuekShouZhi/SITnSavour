import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";

const updateStatusSchema = z.object({
  status: z.enum(["PAID", "PREPARING", "READY", "COMPLETED", "CANCELLED"]),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ orderNumber: string }> }
) {
  try {
    const { orderNumber } = await context.params;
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

    // Server-side Stripe verification fallback: if webhook hasn't arrived yet (e.g. localhost without Stripe CLI),
    // verify session.payment_status directly with Stripe's API using our secret key.
    if (order.status === "PENDING_PAYMENT") {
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

            const eventId = `stripe_sync_${session.id}`;
            await prisma.$transaction(async (tx) => {
              await tx.payment.update({
                where: { id: pendingStripePayment.id },
                data: {
                  status: "SUCCEEDED",
                  stripePaymentIntentId: paymentIntentId,
                  cardBrand,
                  cardLast4,
                  paidAt: new Date(),
                },
              });
              await tx.order.update({
                where: { id: order!.id },
                data: { status: "PAID" },
              });
              await tx.paymentEvent.upsert({
                where: { externalEventId: eventId },
                update: {},
                create: {
                  provider: "STRIPE",
                  externalEventId: eventId,
                  type: "checkout.session.verified_sync",
                  payload: { sessionId: session.id, payment_status: session.payment_status },
                  processedAt: new Date(),
                  paymentId: pendingStripePayment.id,
                },
              });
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
          console.error("Stripe session sync error:", syncErr);
        }
      }
    }

    return NextResponse.json({ order });
  } catch (err) {
    console.error("GET /api/orders/[orderNumber] error:", err);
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
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

    const order = await prisma.order.update({
      where: { orderNumber },
      data: { status: parsed.data.status },
      include: {
        merchant: { include: { outlet: true } },
        items: true,
      },
    });

    return NextResponse.json({ order });
  } catch (err) {
    console.error("PATCH /api/orders/[orderNumber] error:", err);
    return NextResponse.json({ error: "Failed to update order status" }, { status: 500 });
  }
}
