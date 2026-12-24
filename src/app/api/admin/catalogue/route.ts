import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";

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
  opensAt: z.string().regex(/^\d{2}:\d{2}$/),
  closesAt: z.string().regex(/^\d{2}:\d{2}$/),
  takeawayFeeCents: z.number().int().min(0).max(5000).default(30),
});

const createMenuItemSchema = z.object({
  entity: z.literal("menuItem"),
  merchantId: z.string().min(1),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(300).optional().nullable(),
  priceCents: z.number().int().min(10).max(50000),
  category: z.string().trim().min(1).max(60),
  dietaryTags: z.array(z.string().trim().min(1)).default([]),
});

const createSchema = z.discriminatedUnion("entity", [
  createOutletSchema,
  createMerchantSchema,
  createMenuItemSchema,
]);

const updateSchema = z.discriminatedUnion("entity", [
  z.object({
    entity: z.literal("outlet"),
    id: z.string().min(1),
    name: z.string().trim().min(1).max(120).optional(),
    address: z.string().trim().max(240).nullable().optional(),
    sortOrder: z.number().int().min(0).max(999).optional(),
  }),
  z.object({
    entity: z.literal("merchant"),
    id: z.string().min(1),
    name: z.string().trim().min(1).max(120).optional(),
    cuisine: z.string().trim().max(80).nullable().optional(),
    opensAt: z.string().regex(/^\d{2}:\d{2}$/).optional(),
    closesAt: z.string().regex(/^\d{2}:\d{2}$/).optional(),
    takeawayFeeCents: z.number().int().min(0).max(5000).optional(),
    isActive: z.boolean().optional(),
  }),
  z.object({
    entity: z.literal("menuItem"),
    id: z.string().min(1),
    name: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(300).nullable().optional(),
    priceCents: z.number().int().min(10).max(50000).optional(),
    category: z.string().trim().min(1).max(60).optional(),
    dietaryTags: z.array(z.string()).optional(),
    isAvailable: z.boolean().optional(),
  }),
]);

export async function GET() {
  const auth = await requireRole("ADMIN");
  if (auth.error) return auth.error;

  const outlets = await prisma.outlet.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      merchants: {
        orderBy: { name: "asc" },
        include: {
          menuItems: { orderBy: [{ sortOrder: "asc" }, { name: "asc" }] },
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

    if (d.entity === "merchant") {
      const merchant = await prisma.merchant.create({
        data: {
          outletId: d.outletId,
          name: d.name,
          cuisine: d.cuisine || null,
          description: d.description || null,
          opensAt: d.opensAt,
          closesAt: d.closesAt,
          takeawayFeeCents: d.takeawayFeeCents,
          isActive: true,
        },
      });
      return NextResponse.json({ merchant }, { status: 201 });
    }

    const menuItem = await prisma.menuItem.create({
      data: {
        merchantId: d.merchantId,
        name: d.name,
        description: d.description || null,
        priceCents: d.priceCents,
        category: d.category,
        dietaryTags: d.dietaryTags,
        isAvailable: true,
      },
    });
    return NextResponse.json({ menuItem }, { status: 201 });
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
    if (d.entity === "merchant") {
      const { entity: _e, id, ...rest } = d;
      void _e;
      const merchant = await prisma.merchant.update({ where: { id }, data: rest });
      return NextResponse.json({ merchant });
    }
    const { entity: _e, id, ...rest } = d;
    void _e;
    const menuItem = await prisma.menuItem.update({ where: { id }, data: rest });
    return NextResponse.json({ menuItem });
  } catch (err) {
    console.error("PATCH /api/admin/catalogue error:", err);
    return NextResponse.json({ error: "Unable to update record" }, { status: 500 });
  }
}
