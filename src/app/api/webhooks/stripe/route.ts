import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";
import { validateEnv } from "@/lib/env";
import { markOrderPaid, markPaymentFailed } from "@/lib/payments";

async function extractCardDetails(stripe: Stripe, paymentIntentId: string | null) {
  let cardBrand: string | null = null;
  let cardLast4: string | null = null;
  if (!paymentIntentId) return { cardBrand, cardLast4 };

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
  return { cardBrand, cardLast4 };
}

export async function POST(req: Request) {
  validateEnv();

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
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const existingEvent = await prisma.paymentEvent.findUnique({
    where: { externalEventId: event.id },
  });
  if (existingEvent) {
    return NextResponse.json({ received: true, duplicate: true });
  }

  try {
    if (
      event.type === "checkout.session.completed" ||
      event.type === "checkout.session.async_payment_succeeded"
    ) {
      const session = event.data.object as Stripe.Checkout.Session;
      const payment = await prisma.payment.findUnique({
        where: { stripeCheckoutSessionId: session.id },
      });

      // Only mark PAID when Stripe confirms payment_status === "paid"
      if (payment && session.payment_status === "paid") {
        const paymentIntentId =
          typeof session.payment_intent === "string" ? session.payment_intent : null;
        const { cardBrand, cardLast4 } = await extractCardDetails(stripe, paymentIntentId);

        await markOrderPaid({
          orderId: payment.orderId,
          paymentId: payment.id,
          provider: "STRIPE",
          externalEventId: event.id,
          eventType: event.type,
          payload: { id: event.id, type: event.type, sessionId: session.id },
          verifiedAmountCents: session.amount_total,
          verifiedCurrency: session.currency,
          stripePaymentIntentId: paymentIntentId,
          cardBrand,
          cardLast4,
        });
      } else {
        // Record event idempotently without marking PAID (e.g. async payment still processing)
        await prisma.paymentEvent.upsert({
          where: { externalEventId: event.id },
          update: {},
          create: {
            provider: "STRIPE",
            externalEventId: event.id,
            type: event.type,
            payload: { id: event.id, type: event.type, payment_status: session.payment_status },
            processedAt: new Date(),
            paymentId: payment?.id ?? null,
          },
        });
      }
    } else if (event.type === "checkout.session.async_payment_failed") {
      const session = event.data.object as Stripe.Checkout.Session;
      const payment = await prisma.payment.findUnique({
        where: { stripeCheckoutSessionId: session.id },
      });

      if (payment) {
        await markPaymentFailed({
          orderId: payment.orderId,
          paymentId: payment.id,
          provider: "STRIPE",
          externalEventId: event.id,
          eventType: event.type,
          payload: { id: event.id, type: event.type, sessionId: session.id },
          failureCode: "async_payment_failed",
          failureMessage: "Asynchronous Stripe payment failed",
        });
      }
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
        await tx.paymentEvent.upsert({
          where: { externalEventId: event.id },
          update: {},
          create: {
            provider: "STRIPE",
            externalEventId: event.id,
            type: event.type,
            payload: { id: event.id, type: event.type, sessionId: session.id },
            processedAt: new Date(),
            paymentId: payment?.id ?? null,
          },
        });
      });
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("Stripe webhook processing error:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Webhook handler failed" }, { status: 500 });
  }
}
