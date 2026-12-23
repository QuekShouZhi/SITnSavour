import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isNetsMockMode, queryNetsQr } from "@/lib/nets";

const schema = z.object({
  retrievalRef: z.string().min(1),
  action: z.enum(["confirm", "fail"]).default("confirm"),
  frontendTimeoutStatus: z.union([z.literal(0), z.literal(1)]).default(0),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const { retrievalRef, action, frontendTimeoutStatus } = parsed.data;
    const payment = await prisma.payment.findUnique({
      where: { netsRetrievalRef: retrievalRef },
      include: { order: true },
    });

    if (!payment) {
      return NextResponse.json({ error: "NETS payment not found" }, { status: 404 });
    }

    if (payment.status === "SUCCEEDED") {
      return NextResponse.json({
        paid: true,
        orderNumber: payment.order.orderNumber,
      });
    }

    let verifiedSuccess = action === "confirm";
    let responseCode: string | undefined;
    let rawPayload: Record<string, unknown> = { mode: "mock", action, retrievalRef };

    if (!isNetsMockMode()) {
      const result = await queryNetsQr({
        retrievalRef,
        frontendTimeoutStatus,
      });
      verifiedSuccess = result.paid;
      responseCode = result.responseCode;
      rawPayload = result.raw;
    }

    const eventId = `nets_query_${retrievalRef}_${verifiedSuccess ? "ok" : "fail"}`;

    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: verifiedSuccess
          ? { status: "SUCCEEDED", paidAt: new Date() }
          : {
              status: "FAILED",
              failureCode: responseCode ?? null,
              failureMessage: "NETS QR payment failed or timed out",
            },
      });

      await tx.order.update({
        where: { id: payment.orderId },
        data: { status: verifiedSuccess ? "PAID" : "PAYMENT_FAILED" },
      });

      await tx.paymentEvent.upsert({
        where: { externalEventId: eventId },
        update: {},
        create: {
          provider: "NETS_QR",
          externalEventId: eventId,
          type: verifiedSuccess ? "nets.qr.succeeded" : "nets.qr.failed",
          payload: JSON.parse(JSON.stringify(rawPayload)),
          processedAt: new Date(),
          paymentId: payment.id,
        },
      });
    });

    return NextResponse.json({
      paid: verifiedSuccess,
      responseCode,
      orderNumber: payment.order.orderNumber,
    });
  } catch (err) {
    console.error("POST /api/payments/nets/confirm error:", err);
    return NextResponse.json({ error: "Failed to verify NETS payment" }, { status: 500 });
  }
}
