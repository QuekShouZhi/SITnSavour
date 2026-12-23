import { prisma } from "@/lib/prisma";
import { getNetsBaseUrl, getNetsHeaders, isNetsMockMode } from "@/lib/nets";

export const dynamic = "force-dynamic";

/**
 * Server-side SSE proxy for NETS S2S Webhook:
 * GET {baseUrl}/v1/common/payments/nets/webhook?txn_retrieval_ref={retrievalRef}
 * Keeps api-key and project-id strictly on the server and marks the order PAID in Prisma on scan.
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const retrievalRef = searchParams.get("retrievalRef");

  if (!retrievalRef) {
    return new Response("Missing retrievalRef", { status: 400 });
  }

  if (isNetsMockMode()) {
    return new Response("NETS stream is only used in live/sandbox mode", { status: 400 });
  }

  const payment = await prisma.payment.findUnique({
    where: { netsRetrievalRef: retrievalRef },
    include: { order: true },
  });

  if (!payment) {
    return new Response("Payment not found", { status: 404 });
  }

  const encoder = new TextEncoder();
  const baseUrl = getNetsBaseUrl();
  const upstreamUrl = `${baseUrl}/common/payments/nets/webhook?txn_retrieval_ref=${encodeURIComponent(
    retrievalRef
  )}`;

  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (payload: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };

      const abortController = new AbortController();
      req.signal.addEventListener("abort", () => abortController.abort());

      // Keep browser EventSource alive during the 5-minute scan window
      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": keep-alive\n\n"));
        } catch {
          clearInterval(heartbeat);
        }
      }, 25000);

      try {
        const upstream = await fetch(upstreamUrl, {
          method: "GET",
          headers: {
            ...getNetsHeaders(),
            Accept: "text/event-stream",
          },
          signal: abortController.signal,
        });

        if (!upstream.ok || !upstream.body) {
          sendEvent({ status: "ERROR", message: `Upstream NETS webhook HTTP ${upstream.status}` });
          controller.close();
          return;
        }

        const reader = upstream.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith("data:")) continue;
            const rawJson = trimmed.slice(5).trim();
            if (!rawJson) continue;

            try {
              const data = JSON.parse(rawJson);
              const msg = String(data?.message || "");
              const responseCode = String(data?.response_code || "");

              if (msg === "QR code scanned" && responseCode === "00") {
                const eventId = `nets_s2s_${retrievalRef}_ok`;
                await prisma.$transaction(async (tx) => {
                  await tx.payment.update({
                    where: { id: payment.id },
                    data: { status: "SUCCEEDED", paidAt: new Date() },
                  });
                  await tx.order.update({
                    where: { id: payment.orderId },
                    data: { status: "PAID" },
                  });
                  await tx.paymentEvent.upsert({
                    where: { externalEventId: eventId },
                    update: {},
                    create: {
                      provider: "NETS_QR",
                      externalEventId: eventId,
                      type: "nets.s2s.scanned",
                      payload: data,
                      processedAt: new Date(),
                      paymentId: payment.id,
                    },
                  });
                });

                sendEvent({
                  status: "PAID",
                  orderNumber: payment.order.orderNumber,
                  responseCode,
                });
                abortController.abort();
                controller.close();
                return;
              } else if (msg.toLowerCase().includes("timeout")) {
                sendEvent({ status: "TIMEOUT", message: msg });
                abortController.abort();
                controller.close();
                return;
              }
            } catch {
              // Ignore non-JSON heartbeat lines
            }
          }
        }
      } catch (err) {
        if (!abortController.signal.aborted) {
          console.error("NETS SSE stream error:", err);
          sendEvent({ status: "ERROR", message: "Stream disconnected" });
        }
      } finally {
        clearInterval(heartbeat);
        try {
          controller.close();
        } catch {
          // Already closed
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
