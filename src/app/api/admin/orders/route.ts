import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";

const orderStatusSchema = z.enum([
  "PENDING_PAYMENT",
  "PAID",
  "PREPARING",
  "READY",
  "COMPLETED",
  "PAYMENT_FAILED",
  "CANCELLED",
]);

export async function GET(req: Request) {
  const auth = await requireRole("ADMIN");
  if (auth.error) return auth.error;

  const { searchParams } = new URL(req.url);
  const rawStatus = searchParams.get("status");
  let validStatus: z.infer<typeof orderStatusSchema> | undefined;
  if (rawStatus) {
    const parsed = orderStatusSchema.safeParse(rawStatus);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid order status filter" }, { status: 400 });
    }
    validStatus = parsed.data;
  }

  const orders = await prisma.order.findMany({
    where: validStatus ? { status: validStatus } : undefined,
    include: {
      merchant: { include: { outlet: true } },
      items: true,
      payments: { orderBy: { createdAt: "desc" }, take: 1 },
      user: { select: { firstName: true, lastName: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const safeOrders = orders.map(({ guestAccessToken: _g, ...rest }) => {
    void _g;
    return rest;
  });

  return NextResponse.json({ orders: safeOrders });
}
