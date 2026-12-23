import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const merchantId = searchParams.get("merchantId") || undefined;

    const paidStatuses = ["PAID", "PREPARING", "READY", "COMPLETED"] as const;

    const [orders, merchants, payments] = await Promise.all([
      prisma.order.findMany({
        where: {
          status: { in: [...paidStatuses] },
          ...(merchantId ? { merchantId } : {}),
        },
        include: {
          items: true,
          merchant: { include: { outlet: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.merchant.findMany({
        where: { isActive: true },
        include: { outlet: true },
        orderBy: { name: "asc" },
      }),
      prisma.payment.findMany({
        where: {
          status: "SUCCEEDED",
          ...(merchantId ? { order: { merchantId } } : {}),
        },
      }),
    ]);

    const totalOrders = orders.length;
    const totalRevenueCents = orders.reduce((sum, o) => sum + o.totalCents, 0);
    const averageOrderValueCents =
      totalOrders > 0 ? Math.round(totalRevenueCents / totalOrders) : 0;

    // Order type split
    const dineInCount = orders.filter((o) => o.type === "DINE_IN").length;
    const takeawayCount = orders.filter((o) => o.type === "TAKEAWAY").length;

    // Hourly popular times (7 AM - 10 PM)
    const hourBuckets: Record<number, number> = {};
    for (let h = 7; h <= 22; h++) hourBuckets[h] = 0;
    for (const o of orders) {
      const sgHour = Number(
        new Intl.DateTimeFormat("en-GB", {
          timeZone: "Asia/Singapore",
          hour: "2-digit",
          hour12: false,
        }).format(o.createdAt)
      );
      if (sgHour >= 7 && sgHour <= 22) {
        hourBuckets[sgHour] = (hourBuckets[sgHour] || 0) + 1;
      }
    }
    const hourlyPopularTimes = Object.entries(hourBuckets).map(([hour, count]) => ({
      hour: `${hour.padStart(2, "0")}:00`,
      orders: count,
    }));

    // Top selling items
    const itemMap = new Map<string, { name: string; quantity: number; revenueCents: number }>();
    for (const o of orders) {
      for (const item of o.items) {
        const cur = itemMap.get(item.name) || { name: item.name, quantity: 0, revenueCents: 0 };
        cur.quantity += item.quantity;
        cur.revenueCents += item.lineTotalCents;
        itemMap.set(item.name, cur);
      }
    }
    const topSellingItems = [...itemMap.values()]
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 6);

    // Payment method split
    const stripeCount = payments.filter((p) => p.method === "STRIPE").length;
    const netsCount = payments.filter((p) => p.method === "NETS_QR").length;

    return NextResponse.json({
      summary: {
        totalOrders,
        totalRevenueCents,
        averageOrderValueCents,
        activeMerchantsCount: merchants.length,
      },
      merchants: merchants.map((m) => ({
        id: m.id,
        name: m.name,
        outletName: m.outlet.name,
      })),
      orderTypeSplit: [
        { name: "Dine-In", value: dineInCount },
        { name: "Takeaway", value: takeawayCount },
      ],
      paymentMethodSplit: [
        { name: "Stripe", value: stripeCount },
        { name: "NETS QR", value: netsCount },
      ],
      hourlyPopularTimes,
      topSellingItems,
    });
  } catch (err) {
    console.error("GET /api/trends error:", err);
    return NextResponse.json({ error: "Failed to load trends" }, { status: 500 });
  }
}
