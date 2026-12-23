import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { estimateWaitMinutes, haversineKm, isMerchantOpen } from "@/lib/format";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const lat = searchParams.get("lat") ? Number(searchParams.get("lat")) : null;
    const lng = searchParams.get("lng") ? Number(searchParams.get("lng")) : null;

    const outlets = await prisma.outlet.findMany({
      where: { merchants: { some: { isActive: true } } }, // hide outlets with no active stalls
      include: {
        merchants: {
          where: { isActive: true },
          include: {
            _count: {
              select: {
                menuItems: { where: { isAvailable: true } },
                orders: { where: { status: { in: ["PAID", "PREPARING"] } } },
              },
            },
          },
          orderBy: { name: "asc" },
        },
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });

    const enriched = outlets.map((outlet) => {
      const distanceKm =
        lat !== null && lng !== null && outlet.latitude !== null && outlet.longitude !== null
          ? Number(haversineKm(lat, lng, outlet.latitude, outlet.longitude).toFixed(2))
          : null;

      return {
        ...outlet,
        distanceKm,
        merchants: outlet.merchants.map((m) => ({
          id: m.id,
          name: m.name,
          description: m.description,
          cuisine: m.cuisine,
          imageUrl: m.imageUrl,
          opensAt: m.opensAt,
          closesAt: m.closesAt,
          takeawayFeeCents: m.takeawayFeeCents,
          isOpen: isMerchantOpen(m.opensAt, m.closesAt, outlet.timezone),
          availableItemCount: m._count.menuItems,
          estimatedWaitMinutes: estimateWaitMinutes(m._count.orders),
        })),
      };
    });

    if (lat !== null && lng !== null) {
      enriched.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
    }

    return NextResponse.json({ outlets: enriched });
  } catch (err) {
    console.error("GET /api/outlets error:", err);
    return NextResponse.json({ error: "Failed to load outlets" }, { status: 500 });
  }
}
