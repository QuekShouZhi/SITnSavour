import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import {
  APP_CURRENCY,
  isMerchantOpen,
  isPickupTimeWithinHours,
} from "@/lib/format";
import { nextDailyOrderNumber } from "@/lib/order-number";
import { enforceRateLimit } from "@/lib/rate-limit";
import {
  optionalEmailSchema,
  optionalSgMobileSchema,
  orderNumberSchema,
  sanitizeText,
} from "@/lib/validation";

const createOrderSchema = z.object({
  merchantId: z.string().min(1).max(64),
  type: z.enum(["DINE_IN", "TAKEAWAY"]),
  pickupTime: z.string().datetime().nullable().optional(),
  contactEmail: optionalEmailSchema,
  contactPhone: optionalSgMobileSchema,
  items: z
    .array(
      z.object({
        menuItemId: z.string().min(1).max(64),
        quantity: z.number().int().min(1).max(20),
        remarks: z
          .string()
          .max(200)
          .transform((v) => sanitizeText(v))
          .optional(),
      })
    )
    .min(1, "Cart cannot be empty")
    .max(50, "Too many items in a single order"),
});

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    const { searchParams } = new URL(req.url);
    const orderNumber = searchParams.get("orderNumber")?.trim().toUpperCase();
    const contact = searchParams.get("contact")?.trim();

    // Guest lookup: MUST provide BOTH orderNumber AND matching email/phone
    if (orderNumber || contact) {
      const limited = await enforceRateLimit(req, "order_lookup");
      if (limited) return limited;

      if (!orderNumber || !contact) {
        return NextResponse.json(
          { error: "Both Order Number and matching mobile number or email are required." },
          { status: 400 }
        );
      }

      const validOrderNumber = orderNumberSchema.safeParse(orderNumber);
      if (!validOrderNumber.success || contact.length > 254) {
        return NextResponse.json({ orders: [] });
      }

      const orders = await prisma.order.findMany({
        where: {
          orderNumber: validOrderNumber.data,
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

    if (!user) {
      return NextResponse.json({ orders: [], requiresLookup: true });
    }

    // Signed-in users ONLY see orders linked to their verified userId
    const orders = await prisma.order.findMany({
      where: { userId: user.id },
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
  const limited = await enforceRateLimit(req, "order_create");
  if (limited) return limited;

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

    if (!user && !contactPhone) {
      return NextResponse.json(
        { error: "A valid 8-digit SG mobile number is required for guest orders" },
        { status: 400 }
      );
    }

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
      return NextResponse.json({ error: "This stall is currently unavailable." }, { status: 404 });
    }

    if (!isMerchantOpen(merchant.opensAt, merchant.closesAt, merchant.outlet.timezone)) {
      return NextResponse.json(
        {
          error: `${merchant.name} is currently closed (operating hours: ${merchant.opensAt}–${merchant.closesAt}).`,
        },
        { status: 400 }
      );
    }

    if (data.type === "TAKEAWAY" && data.pickupTime) {
      const pickupDate = new Date(data.pickupTime);
      if (pickupDate.getTime() < Date.now() - 60_000) {
        return NextResponse.json(
          { error: "Pickup time cannot be in the past." },
          { status: 400 }
        );
      }
      if (
        !isPickupTimeWithinHours(
          pickupDate,
          merchant.opensAt,
          merchant.closesAt,
          merchant.outlet.timezone
        )
      ) {
        return NextResponse.json(
          {
            error: `Pickup time must be within operating hours (${merchant.opensAt}–${merchant.closesAt}).`,
          },
          { status: 400 }
        );
      }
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
    const orderItemsData: Array<{
      menuItemId: string;
      name: string;
      unitPriceCents: number;
      quantity: number;
      lineTotalCents: number;
      remarks: string | null;
    }> = [];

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
    const guestAccessToken = user ? null : randomBytes(24).toString("hex");

    const order = await prisma.$transaction(async (tx) => {
      const orderNumber = await nextDailyOrderNumber(tx);
      return tx.order.create({
        data: {
          orderNumber,
          type: data.type,
          status: "PENDING_PAYMENT",
          pickupTime: data.type === "TAKEAWAY" && data.pickupTime ? new Date(data.pickupTime) : null,
          contactEmail,
          contactPhone,
          guestAccessToken,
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
    });

    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    console.error("POST /api/orders error:", err);
    return NextResponse.json({ error: "Failed to create order" }, { status: 500 });
  }
}
