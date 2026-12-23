import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isNetsConfigured, requestNetsQr } from "@/lib/nets";

const schema = z.object({
  orderNumber: z.string().min(1),
});

export async function POST(req: Request) {
  try {
    if (!isNetsConfigured()) {
      return NextResponse.json(
        { error: "NETS QR payment is currently unavailable." },
        { status: 503 }
      );
    }

    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Missing orderNumber" }, { status: 400 });
    }

    const order = await prisma.order.findUnique({
      where: { orderNumber: parsed.data.orderNumber },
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

    const qrResult = await requestNetsQr({
      amountCents: order.totalCents,
      mobileNumber: order.contactPhone,
    });

    const payment = await prisma.payment.create({
      data: {
        orderId: order.id,
        method: "NETS_QR",
        status: "PENDING",
        amountCents: order.totalCents,
        currency: order.currency,
        netsRetrievalRef: qrResult.retrievalRef,
      },
    });

    return NextResponse.json({
      paymentId: payment.id,
      ...qrResult,
    });
  } catch (err) {
    console.error("POST /api/payments/nets/request error:", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate NETS QR" },
      { status: 500 }
    );
  }
}
