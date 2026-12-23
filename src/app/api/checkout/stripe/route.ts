import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";

const schema = z.object({
  orderNumber: z.string().min(1),
  simulateSuccess: z.boolean().optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Missing orderNumber" }, { status: 400 });
    }

    const order = await prisma.order.findUnique({
      where: { orderNumber: parsed.data.orderNumber },
      include: {
        merchant: true,
        items: true,
      },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (order.status !== "PENDING_PAYMENT" && order.status !== "PAYMENT_FAILED") {
      return NextResponse.json(
        { error: `Order is already in status ${order.status}` },
        { status: 400 }
      );
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const tokenQuery = order.guestAccessToken
      ? `&token=${encodeURIComponent(order.guestAccessToken)}`
      : "";
    const stripe = getStripe();

    if (!stripe) {
      // Demo fallback when STRIPE_SECRET_KEY is not configured locally
      if (parsed.data.simulateSuccess) {
        const eventId = `evt_demo_stripe_${order.orderNumber}_${Date.now()}`;
        const payment = await prisma.payment.create({
          data: {
            orderId: order.id,
            method: "STRIPE",
            status: "SUCCEEDED",
            amountCents: order.totalCents,
            currency: order.currency,
            cardBrand: "visa",
            cardLast4: "4242",
            paidAt: new Date(),
            events: {
              create: {
                provider: "STRIPE",
                externalEventId: eventId,
                type: "checkout.session.completed.demo",
                payload: { demo: true, orderNumber: order.orderNumber },
                processedAt: new Date(),
              },
            },
          },
        });

        await prisma.order.update({
          where: { id: order.id },
          data: { status: "PAID" },
        });

        return NextResponse.json({
          mode: "demo",
          paid: true,
          paymentId: payment.id,
          redirectUrl: `${appUrl}/orders/${order.orderNumber}?paid=1${tokenQuery}`,
        });
      }

      return NextResponse.json({
        mode: "demo",
        requiresDemoConfirm: true,
        message: "STRIPE_SECRET_KEY is not configured. Use Demo Stripe Test Payment to complete checkout.",
      });
    }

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

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: lineItems,
      customer_email: order.contactEmail || undefined,
      metadata: {
        orderId: order.id,
        orderNumber: order.orderNumber,
      },
      success_url: `${appUrl}/orders/${order.orderNumber}?paid=1${tokenQuery}`,
      cancel_url: `${appUrl}/checkout?order=${order.orderNumber}&cancelled=1`,
    });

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

    return NextResponse.json({
      mode: "live",
      checkoutUrl: session.url,
    });
  } catch (err) {
    console.error("POST /api/checkout/stripe error:", err);
    return NextResponse.json({ error: "Failed to initiate Stripe checkout" }, { status: 500 });
  }
}
