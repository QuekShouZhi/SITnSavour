import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";

export async function GET(req: Request) {
  const auth = await requireRole("KITCHEN", "ADMIN");
  if (auth.error) return auth.error;

  try {
    const { searchParams } = new URL(req.url);
    const requestedMerchantId = searchParams.get("merchantId") || undefined;
    const rawDays = Number(searchParams.get("days") || "30");
    const windowDays = Number.isFinite(rawDays)
      ? Math.min(365, Math.max(1, Math.floor(rawDays)))
      : 30;
    const sinceDate = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000);

    let allowedMerchantIds: string[] | undefined;

    if (auth.user.role === "KITCHEN") {
      if (auth.user.merchantIds.length === 0) {
        return NextResponse.json({
          summary: {
            totalOrders: 0,
            totalRevenueCents: 0,
            averageOrderValueCents: 0,
            activeMerchantsCount: 0,
          },
          merchants: [],
          orderTypeSplit: [
            { name: "Dine-In", value: 0 },
            { name: "Takeaway", value: 0 },
          ],
          paymentMethodSplit: [
            { name: "Stripe", value: 0 },
            { name: "NETS QR", value: 0 },
          ],
          hourlyPopularTimes: [],
          topSellingItems: [],
        });
      }
      if (requestedMerchantId && !auth.user.merchantIds.includes(requestedMerchantId)) {
        return NextResponse.json(
          { error: "You do not have access to this stall's trends" },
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
    const paidStatuses = ["PAID", "PREPARING", "READY", "COMPLETED"] as const;

    const [orders, merchants, payments] = await Promise.all([
      prisma.order.findMany({
        where: {
          status: { in: [...paidStatuses] },
          createdAt: { gte: sinceDate },
          ...(merchantFilter ? { merchantId: merchantFilter } : {}),
        },
        select: {
          totalCents: true,
          type: true,
          createdAt: true,
          items: {
            select: { name: true, quantity: true, lineTotalCents: true },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.merchant.findMany({
        where: {
          isActive: true,
          ...(auth.user.role === "KITCHEN"
            ? { id: { in: auth.user.merchantIds } }
            : {}),
        },
        select: {
          id: true,
          name: true,
          outlet: { select: { name: true } },
        },
        orderBy: { name: "asc" },
      }),
      prisma.payment.findMany({
        where: {
          status: "SUCCEEDED",
          createdAt: { gte: sinceDate },
          ...(merchantFilter ? { order: { merchantId: merchantFilter } } : {}),
        },
        select: { method: true },
      }),
    ]);

    const totalOrders = orders.length;
    const totalRevenueCents = orders.reduce((sum, o) => sum + o.totalCents, 0);
    const averageOrderValueCents =
      totalOrders > 0 ? Math.round(totalRevenueCents / totalOrders) : 0;

    const dineInCount = orders.filter((o) => o.type === "DINE_IN").length;
    const takeawayCount = orders.filter((o) => o.type === "TAKEAWAY").length;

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
