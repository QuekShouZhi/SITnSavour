import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireMerchantAccess, requireRole } from "@/lib/auth";

export async function GET(req: Request) {
  const auth = await requireRole("KITCHEN", "ADMIN");
  if (auth.error) return auth.error;

  try {
    const { searchParams } = new URL(req.url);
    const requestedMerchantId = searchParams.get("merchantId") || undefined;

    let allowedMerchantIds: string[] | undefined;

    if (auth.user.role === "KITCHEN") {
      if (auth.user.merchantIds.length === 0) {
        return NextResponse.json({ merchants: [], orders: [], menuItems: [] });
      }
      if (requestedMerchantId && !auth.user.merchantIds.includes(requestedMerchantId)) {
        return NextResponse.json(
          { error: "You do not have access to this stall" },
          { status: 403 }
        );
      }
      allowedMerchantIds = requestedMerchantId
        ? [requestedMerchantId]
        : auth.user.merchantIds;
    } else if (requestedMerchantId) {
      allowedMerchantIds = [requestedMerchantId];
    }

    const merchantFilter = allowedMerchantIds ? { in: allowedMerchantIds } : undefined;

    const [merchants, orders, menuItems] = await Promise.all([
      prisma.merchant.findMany({
        where:
          auth.user.role === "KITCHEN"
            ? { id: { in: auth.user.merchantIds } }
            : undefined,
        include: { outlet: true },
        orderBy: { name: "asc" },
      }),
      prisma.order.findMany({
        where: {
          ...(merchantFilter ? { merchantId: merchantFilter } : {}),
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
        where: merchantFilter ? { merchantId: merchantFilter } : undefined,
        include: { merchant: true },
        orderBy: [{ merchantId: "asc" }, { sortOrder: "asc" }],
      }),
    ]);

    const safeOrders = orders.map(({ guestAccessToken: _g, ...rest }) => {
      void _g;
      return rest;
    });

    return NextResponse.json({ merchants, orders: safeOrders, menuItems });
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

    const existing = await prisma.menuItem.findUnique({
      where: { id: parsed.data.menuItemId },
      select: { id: true, merchantId: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Menu item not found" }, { status: 404 });
    }

    const auth = await requireMerchantAccess(existing.merchantId);
    if (auth.error) return auth.error;

    const updated = await prisma.menuItem.update({
      where: { id: existing.id },
      data: { isAvailable: parsed.data.isAvailable },
    });

    return NextResponse.json({ menuItem: updated });
  } catch (err) {
    console.error("PATCH /api/merchant/kds error:", err);
    return NextResponse.json({ error: "Failed to update menu item" }, { status: 500 });
  }
}
