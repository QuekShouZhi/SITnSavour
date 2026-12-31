import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { estimateWaitMinutes, isMerchantOpen } from "@/lib/format";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const merchant = await prisma.merchant.findUnique({
      where: { id },
      include: {
        outlet: true,
        menuItems: {
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        },
        _count: {
          select: {
            orders: { where: { status: { in: ["PAID", "PREPARING"] } } },
          },
        },
      },
    });

    if (!merchant || !merchant.isActive) {
      return NextResponse.json({ error: "Merchant not found" }, { status: 404 });
    }

    return NextResponse.json({
      merchant: {
        ...merchant,
        isOpen: isMerchantOpen(merchant.opensAt, merchant.closesAt, merchant.outlet.timezone),
        estimatedWaitMinutes: estimateWaitMinutes(merchant._count.orders),
      },
    });
  } catch (err) {
    console.error("GET /api/merchants/[id] error:", err);
    return NextResponse.json({ error: "Failed to load merchant" }, { status: 500 });
  }
}
