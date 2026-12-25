import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";

const optionalUrl = z
  .string()
  .trim()
  .url("Must be a valid URL")
  .nullable()
  .optional()
  .or(z.literal(""));

const createOutletSchema = z.object({
  entity: z.literal("outlet"),
  name: z.string().trim().min(1).max(120),
  type: z.enum(["FOOD_COURT", "STANDALONE"]),
  address: z.string().trim().max(240).optional().nullable(),
  timezone: z.string().trim().default("Asia/Singapore"),
  sortOrder: z.number().int().min(0).max(999).default(50),
});

const createMerchantSchema = z.object({
  entity: z.literal("merchant"),
  outletId: z.string().min(1),
  name: z.string().trim().min(1).max(120),
  cuisine: z.string().trim().max(80).optional().nullable(),
  description: z.string().trim().max(300).optional().nullable(),
  imageUrl: optionalUrl,
  opensAt: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:mm format"),
  closesAt: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:mm format"),
  takeawayFeeCents: z.number().int().min(0).max(5000).default(30),
});

const createSchema = z.discriminatedUnion("entity", [
  createOutletSchema,
  createMerchantSchema,
]);

const updateSchema = z.discriminatedUnion("entity", [
  z.object({
    entity: z.literal("outlet"),
    id: z.string().min(1),
    name: z.string().trim().min(1).max(120).optional(),
    type: z.enum(["FOOD_COURT", "STANDALONE"]).optional(),
    address: z.string().trim().max(240).nullable().optional(),
    sortOrder: z.number().int().min(0).max(999).optional(),
  }),
  z.object({
    entity: z.literal("merchant"),
    id: z.string().min(1),
    outletId: z.string().min(1).optional(),
    name: z.string().trim().min(1).max(120).optional(),
    cuisine: z.string().trim().max(80).nullable().optional(),
    description: z.string().trim().max(300).nullable().optional(),
    imageUrl: optionalUrl,
    opensAt: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:mm format").optional(),
    closesAt: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:mm format").optional(),
    takeawayFeeCents: z.number().int().min(0).max(5000).optional(),
    isActive: z.boolean().optional(),
  }),
]);

const deleteSchema = z.object({
  entity: z.enum(["outlet", "merchant"]),
  id: z.string().min(1),
});

export async function GET() {
  const auth = await requireRole("ADMIN");
  if (auth.error) return auth.error;

  const outlets = await prisma.outlet.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      merchants: {
        orderBy: { name: "asc" },
        include: {
          _count: { select: { menuItems: true, orders: true } },
        },
      },
    },
  });

  return NextResponse.json({ outlets });
}

export async function POST(req: Request) {
  const auth = await requireRole("ADMIN");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid payload" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.entity === "outlet") {
      const outlet = await prisma.outlet.create({
        data: {
          name: d.name,
          type: d.type,
          address: d.address || null,
          timezone: d.timezone,
          sortOrder: d.sortOrder,
        },
      });
      return NextResponse.json({ outlet }, { status: 201 });
    }

    const merchant = await prisma.merchant.create({
      data: {
        outletId: d.outletId,
        name: d.name,
        cuisine: d.cuisine || null,
        description: d.description || null,
        imageUrl: d.imageUrl ? d.imageUrl : null,
        opensAt: d.opensAt,
        closesAt: d.closesAt,
        takeawayFeeCents: d.takeawayFeeCents,
        isActive: true,
      },
    });
    return NextResponse.json({ merchant }, { status: 201 });
  } catch (err) {
    console.error("POST /api/admin/catalogue error:", err);
    return NextResponse.json({ error: "Unable to create record" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const auth = await requireRole("ADMIN");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid payload" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.entity === "outlet") {
      const { entity: _e, id, ...rest } = d;
      void _e;
      const outlet = await prisma.outlet.update({ where: { id }, data: rest });
      return NextResponse.json({ outlet });
    }

    const { entity: _e, id, imageUrl, ...rest } = d;
    void _e;
    const merchant = await prisma.merchant.update({
      where: { id },
      data: {
        ...rest,
        ...(imageUrl !== undefined ? { imageUrl: imageUrl ? imageUrl : null } : {}),
      },
    });
    return NextResponse.json({ merchant });
  } catch (err) {
    console.error("PATCH /api/admin/catalogue error:", err);
    return NextResponse.json({ error: "Unable to update record" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const auth = await requireRole("ADMIN");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = deleteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid delete request" }, { status: 400 });
    }

    if (parsed.data.entity === "merchant") {
      const orderCount = await prisma.order.count({
        where: { merchantId: parsed.data.id },
      });
      if (orderCount > 0) {
        return NextResponse.json(
          {
            error:
              "Cannot delete a restaurant that has past orders. Deactivate (Hide) it instead to preserve order history.",
          },
          { status: 409 }
        );
      }
      await prisma.merchant.delete({ where: { id: parsed.data.id } });
      return NextResponse.json({ deleted: true });
    }

    const outletOrders = await prisma.order.count({
      where: { merchant: { outletId: parsed.data.id } },
    });
    if (outletOrders > 0) {
      return NextResponse.json(
        {
          error:
            "Cannot delete an outlet whose stalls have past orders. Hide its stalls instead.",
        },
        { status: 409 }
      );
    }

    await prisma.outlet.delete({ where: { id: parsed.data.id } });
    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error("DELETE /api/admin/catalogue error:", err);
    return NextResponse.json({ error: "Unable to delete record" }, { status: 500 });
  }
}
