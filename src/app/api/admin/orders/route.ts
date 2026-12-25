import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";

export async function GET(req: Request) {
  const auth = await requireRole("ADMIN");
  if (auth.error) return auth.error;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") || undefined;

  const orders = await prisma.order.findMany({
    where: status ? { status: status as never } : undefined,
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
