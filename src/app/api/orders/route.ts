import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { APP_CURRENCY, generateOrderNumber } from "@/lib/format";

const createOrderSchema = z.object({
  merchantId: z.string().min(1),
  type: z.enum(["DINE_IN", "TAKEAWAY"]),
  pickupTime: z.string().datetime().nullable().optional(),
  contactEmail: z.string().email().optional().or(z.literal("")),
  contactPhone: z
    .string()
    .trim()
    .regex(/^[89]\d{7}$/, "Enter an 8-digit SG mobile number starting with 8 or 9")
    .optional()
    .or(z.literal("")),
  items: z
    .array(
      z.object({
        menuItemId: z.string().min(1),
        quantity: z.number().int().min(1).max(20),
        remarks: z.string().max(200).optional(),
      })
    )
    .min(1, "Cart cannot be empty"),
});

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    const { searchParams } = new URL(req.url);
    const orderNumber = searchParams.get("orderNumber")?.trim().toUpperCase();
    const contact = searchParams.get("contact")?.trim();

    if (orderNumber && contact) {
      const orders = await prisma.order.findMany({
        where: {
          orderNumber,
          OR: [
            { contactPhone: contact },
            { contactEmail: { equals: contact, mode: "insensitive" } },
          ],
        },
        include: {
          merchant: { include: { outlet: true } },
          items: true,
          payments: { orderBy: { createdAt: "desc" }, take: 1 },
        },
        orderBy: { createdAt: "desc" },
      });
      return NextResponse.json({ orders });
    }

    if (contact && !orderNumber) {
      const orders = await prisma.order.findMany({
        where: {
          OR: [
            { contactPhone: contact },
            { contactEmail: { equals: contact, mode: "insensitive" } },
          ],
        },
        include: {
          merchant: { include: { outlet: true } },
          items: true,
          payments: { orderBy: { createdAt: "desc" }, take: 1 },
        },
        orderBy: { createdAt: "desc" },
        take: 30,
      });
      return NextResponse.json({ orders });
    }

    if (!user) {
      return NextResponse.json({ orders: [], requiresLookup: true });
    }

    const orders = await prisma.order.findMany({
      where: {
        OR: [
          { userId: user.id },
          { contactEmail: { equals: user.email, mode: "insensitive" } },
          ...(user.phone ? [{ contactPhone: user.phone }] : []),
        ],
      },
      include: {
        merchant: { include: { outlet: true } },
        items: true,
        payments: { orderBy: { createdAt: "desc" }, take: 1 },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return NextResponse.json({ orders });
  } catch (err) {
    console.error("GET /api/orders error:", err);
    return NextResponse.json({ error: "Failed to load orders" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid order data" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const user = await getCurrentUser();

    if (data.type === "TAKEAWAY" && !data.pickupTime) {
      return NextResponse.json(
        { error: "Pickup time is required for Takeaway orders" },
        { status: 400 }
      );
    }

    const contactEmail = data.contactEmail || user?.email || null;
    const contactPhone = data.contactPhone || user?.phone || null;

    if (!contactEmail && !contactPhone) {
      return NextResponse.json(
        { error: "Please provide a mobile number or email for order updates" },
        { status: 400 }
      );
    }

    const merchant = await prisma.merchant.findUnique({
      where: { id: data.merchantId },
      include: { outlet: true },
    });

    if (!merchant || !merchant.isActive) {
      return NextResponse.json({ error: "Merchant is unavailable" }, { status: 404 });
    }

    const itemIds = [...new Set(data.items.map((i) => i.menuItemId))];
    const dbItems = await prisma.menuItem.findMany({
      where: {
        id: { in: itemIds },
        merchantId: merchant.id,
        isAvailable: true,
      },
    });

    const dbItemMap = new Map(dbItems.map((i) => [i.id, i]));
    let subtotalCents = 0;
    const orderItemsData = [];

    for (const reqItem of data.items) {
      const dbItem = dbItemMap.get(reqItem.menuItemId);
      if (!dbItem) {
        return NextResponse.json(
          { error: "One or more items are unavailable or belong to another merchant." },
          { status: 400 }
        );
      }
      const lineTotalCents = dbItem.priceCents * reqItem.quantity;
      subtotalCents += lineTotalCents;
      orderItemsData.push({
        menuItemId: dbItem.id,
        name: dbItem.name,
        unitPriceCents: dbItem.priceCents,
        quantity: reqItem.quantity,
        lineTotalCents,
        remarks: reqItem.remarks?.trim() || null,
      });
    }

    const takeawayFeeCents = data.type === "TAKEAWAY" ? merchant.takeawayFeeCents : 0;
    const totalCents = subtotalCents + takeawayFeeCents;

    const order = await prisma.order.create({
      data: {
        orderNumber: generateOrderNumber(),
        type: data.type,
        status: "PENDING_PAYMENT",
        pickupTime: data.type === "TAKEAWAY" && data.pickupTime ? new Date(data.pickupTime) : null,
        contactEmail,
        contactPhone,
        currency: APP_CURRENCY,
        subtotalCents,
        takeawayFeeCents,
        totalCents,
        userId: user?.id ?? null,
        merchantId: merchant.id,
        items: { create: orderItemsData },
      },
      include: {
        merchant: { include: { outlet: true } },
        items: true,
      },
    });

    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    console.error("POST /api/orders error:", err);
    return NextResponse.json({ error: "Failed to create order" }, { status: 500 });
  }
}
