import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { canAccessOrder, getCurrentUser } from "@/lib/auth";
import { getStripe } from "@/lib/stripe";
import { getAppUrl, validateEnv } from "@/lib/env";

const schema = z.object({
  orderNumber: z.string().min(1),
  token: z.string().optional().nullable(),
});

export async function POST(req: Request) {
  try {
    validateEnv();

    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Missing orderNumber" }, { status: 400 });
    }

    const stripe = getStripe();
    if (!stripe) {
      return NextResponse.json(
        { error: "Stripe payment is currently unavailable (server key not configured)." },
        { status: 503 }
      );
    }

    const order = await prisma.order.findUnique({
      where: { orderNumber: parsed.data.orderNumber },
      include: {
        merchant: true,
        items: true,
        payments: {
          where: { method: "STRIPE" },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const user = await getCurrentUser();
    const guestToken = parsed.data.token || req.headers.get("x-order-token");
    if (!canAccessOrder(order, user, guestToken)) {
      return NextResponse.json(
        { error: "You do not have permission to pay for this order" },
        { status: user ? 403 : 401 }
      );
    }

    if (order.status !== "PENDING_PAYMENT" && order.status !== "PAYMENT_FAILED") {
      return NextResponse.json(
        { error: `Order is already in status ${order.status}` },
        { status: 400 }
      );
    }

    // Reuse an existing open Stripe Checkout Session if present, or expire/cancel stale ones
    for (const existingPayment of order.payments) {
      if (existingPayment.status === "PENDING" && existingPayment.stripeCheckoutSessionId) {
        try {
          const existingSession = await stripe.checkout.sessions.retrieve(
            existingPayment.stripeCheckoutSessionId
          );
          if (
            existingSession.status === "open" &&
            existingSession.url &&
            existingSession.amount_total === order.totalCents
          ) {
            return NextResponse.json({ checkoutUrl: existingSession.url, reused: true });
          }
          if (existingSession.status === "open") {
            await stripe.checkout.sessions.expire(existingSession.id).catch(() => {});
          }
        } catch {
          // Session may be unreadable or already expired
        }

        await prisma.payment.update({
          where: { id: existingPayment.id },
          data: { status: "CANCELLED" },
        });
      }
    }

    const appUrl = getAppUrl();
    const tokenQuery = order.guestAccessToken
      ? `&token=${encodeURIComponent(order.guestAccessToken)}`
      : "";

    const lineItems = order.items.map((item) => ({
      price_data: {
        currency: order.currency.toLowerCase(),
        product_data: {
          name: item.name,
          description: item.remarks ? `Remarks: ${item.remarks}` : undefined,
        },
        unit_amount: item.unitPriceCents,
      },
      quantity: item.quantity,
    }));

    if (order.takeawayFeeCents > 0) {
      lineItems.push({
        price_data: {
          currency: order.currency.toLowerCase(),
          product_data: {
            name: "Takeaway Packaging Fee",
            description: order.merchant.name,
          },
          unit_amount: order.takeawayFeeCents,
        },
        quantity: 1,
      });
    }

    const attemptNumber = order.payments.length + 1;
    const idempotencyKey = `sitnsavour_checkout_${order.id}_v${attemptNumber}`;

    const session = await stripe.checkout.sessions.create(
      {
        mode: "payment",
        line_items: lineItems,
        customer_email: order.contactEmail || undefined,
        metadata: {
          orderId: order.id,
          orderNumber: order.orderNumber,
        },
        success_url: `${appUrl}/orders/${order.orderNumber}?paid=1${tokenQuery}`,
        cancel_url: `${appUrl}/checkout?order=${order.orderNumber}&cancelled=1${tokenQuery}`,
      },
      { idempotencyKey }
    );

    await prisma.payment.create({
      data: {
        orderId: order.id,
        method: "STRIPE",
        status: "PENDING",
        amountCents: order.totalCents,
        currency: order.currency,
        stripeCheckoutSessionId: session.id,
      },
    });

    return NextResponse.json({ checkoutUrl: session.url });
  } catch (err) {
    console.error("POST /api/checkout/stripe error:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Failed to initiate Stripe checkout" }, { status: 500 });
  }
}
