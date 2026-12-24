import { prisma } from "@/lib/prisma";
import { getNetsBaseUrl, getNetsHeaders, isNetsConfigured } from "@/lib/nets";
import { markOrderPaid } from "@/lib/payments";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const retrievalRef = searchParams.get("retrievalRef");

  if (!retrievalRef) {
    return new Response("Missing retrievalRef", { status: 400 });
  }

  if (!isNetsConfigured()) {
    return new Response("NETS QR is not configured", { status: 503 });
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
                const amountCents =
                  data?.amt_in_dollars !== undefined && Number.isFinite(Number(data.amt_in_dollars))
                    ? Math.round(Number(data.amt_in_dollars) * 100)
                    : null;

                await markOrderPaid({
                  orderId: payment.orderId,
                  paymentId: payment.id,
                  provider: "NETS_QR",
                  externalEventId: `nets_s2s_${retrievalRef}_ok`,
                  eventType: "nets.s2s.scanned",
                  payload: { message: msg, response_code: responseCode },
                  verifiedAmountCents: amountCents,
                  verifiedCurrency: "SGD",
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
          console.error("NETS SSE stream error:", err instanceof Error ? err.message : err);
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
