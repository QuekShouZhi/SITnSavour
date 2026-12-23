import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const merchantId = searchParams.get("merchantId") || undefined;

    const [merchants, orders, menuItems] = await Promise.all([
      prisma.merchant.findMany({
        include: { outlet: true },
        orderBy: { name: "asc" },
      }),
      prisma.order.findMany({
        where: {
          ...(merchantId ? { merchantId } : {}),
          status: { in: ["PAID", "PREPARING", "READY", "COMPLETED"] },
        },
        include: {
          merchant: { include: { outlet: true } },
          items: true,
          payments: { orderBy: { createdAt: "desc" }, take: 1 },
        },
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
      prisma.menuItem.findMany({
        where: merchantId ? { merchantId } : undefined,
        include: { merchant: true },
        orderBy: [{ merchantId: "asc" }, { sortOrder: "asc" }],
      }),
    ]);

    return NextResponse.json({ merchants, orders, menuItems });
  } catch (err) {
    console.error("GET /api/merchant/kds error:", err);
    return NextResponse.json({ error: "Failed to load kitchen display data" }, { status: 500 });
  }
}

const toggleAvailabilitySchema = z.object({
  menuItemId: z.string().min(1),
  isAvailable: z.boolean(),
});

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const parsed = toggleAvailabilitySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }

    const updated = await prisma.menuItem.update({
      where: { id: parsed.data.menuItemId },
      data: { isAvailable: parsed.data.isAvailable },
    });

    return NextResponse.json({ menuItem: updated });
  } catch (err) {
    console.error("PATCH /api/merchant/kds error:", err);
    return NextResponse.json({ error: "Failed to update menu item" }, { status: 500 });
  }
}
