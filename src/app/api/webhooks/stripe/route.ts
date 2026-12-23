import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";

export async function POST(req: Request) {
  const stripe = getStripe();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!stripe || !webhookSecret) {
    return NextResponse.json({ error: "Stripe webhook not configured" }, { status: 503 });
  }

  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing stripe-signature header" }, { status: 400 });
  }

  const rawBody = await req.text();
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err) {
    console.error("Stripe webhook signature verification failed:", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  // Idempotency check
  const existingEvent = await prisma.paymentEvent.findUnique({
    where: { externalEventId: event.id },
  });
  if (existingEvent) {
    return NextResponse.json({ received: true, duplicate: true });
  }

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      const payment = await prisma.payment.findUnique({
        where: { stripeCheckoutSessionId: session.id },
      });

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

      await prisma.$transaction(async (tx) => {
        if (payment) {
          await tx.payment.update({
            where: { id: payment.id },
            data: {
              status: "SUCCEEDED",
              stripePaymentIntentId: paymentIntentId,
              cardBrand,
              cardLast4,
              paidAt: new Date(),
            },
          });

          await tx.order.update({
            where: { id: payment.orderId },
            data: { status: "PAID" },
          });
        }

        await tx.paymentEvent.create({
          data: {
            provider: "STRIPE",
            externalEventId: event.id,
            type: event.type,
            payload: JSON.parse(JSON.stringify(event)),
            processedAt: new Date(),
            paymentId: payment?.id ?? null,
          },
        });
      });
    } else if (event.type === "checkout.session.expired") {
      const session = event.data.object as Stripe.Checkout.Session;
      const payment = await prisma.payment.findUnique({
        where: { stripeCheckoutSessionId: session.id },
      });

      await prisma.$transaction(async (tx) => {
        if (payment && payment.status === "PENDING") {
          await tx.payment.update({
            where: { id: payment.id },
            data: { status: "CANCELLED" },
          });
        }
        await tx.paymentEvent.create({
          data: {
            provider: "STRIPE",
            externalEventId: event.id,
            type: event.type,
            payload: JSON.parse(JSON.stringify(event)),
            processedAt: new Date(),
            paymentId: payment?.id ?? null,
          },
        });
      });
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("Stripe webhook processing error:", err);
    return NextResponse.json({ error: "Webhook handler failed" }, { status: 500 });
  }
}
