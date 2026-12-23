import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isNetsConfigured, queryNetsQr } from "@/lib/nets";
import { markOrderPaid, markPaymentFailed } from "@/lib/payments";

const schema = z.object({
  retrievalRef: z.string().min(1),
  frontendTimeoutStatus: z.union([z.literal(0), z.literal(1)]).default(0),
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
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const { retrievalRef, frontendTimeoutStatus } = parsed.data;
    const payment = await prisma.payment.findUnique({
      where: { netsRetrievalRef: retrievalRef },
      include: { order: true },
    });

    if (!payment) {
      return NextResponse.json({ error: "NETS payment not found" }, { status: 404 });
    }

    if (payment.status === "SUCCEEDED") {
      return NextResponse.json({
        state: "paid",
        paid: true,
        orderNumber: payment.order.orderNumber,
      });
    }

    const result = await queryNetsQr({ retrievalRef, frontendTimeoutStatus });

    if (result.state === "paid") {
      await markOrderPaid({
        orderId: payment.orderId,
        paymentId: payment.id,
        provider: "NETS_QR",
        externalEventId: `nets_query_${retrievalRef}_ok`,
        eventType: "nets.qr.succeeded",
        payload: result.raw,
        verifiedAmountCents: result.amountCents,
        verifiedCurrency: "SGD",
      });

      return NextResponse.json({
        state: "paid",
        paid: true,
        responseCode: result.responseCode,
        orderNumber: payment.order.orderNumber,
      });
    }

    // IMPORTANT: A pending NETS check MUST NOT mark the payment as failed!
    if (result.state === "pending") {
      return NextResponse.json({
        state: "pending",
        paid: false,
        responseCode: result.responseCode,
        orderNumber: payment.order.orderNumber,
      });
    }

    await markPaymentFailed({
      orderId: payment.orderId,
      paymentId: payment.id,
      provider: "NETS_QR",
      externalEventId: `nets_query_${retrievalRef}_fail`,
      eventType: "nets.qr.failed",
      payload: result.raw,
      failureCode: result.responseCode ?? null,
      failureMessage: "NETS QR payment failed or timed out",
    });

    return NextResponse.json({
      state: "failed",
      paid: false,
      responseCode: result.responseCode,
      orderNumber: payment.order.orderNumber,
    });
  } catch (err) {
    console.error("POST /api/payments/nets/confirm error:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Failed to verify NETS payment" }, { status: 500 });
  }
}
