import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireMerchantAccess } from "@/lib/auth";

const updateMenuItemSchema = z.object({
  menuItemId: z.string().min(1),
  priceCents: z.number().int().min(10).max(50000).optional(),
  description: z.string().trim().max(300).nullable().optional(),
  isAvailable: z.boolean().optional(),
});

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const parsed = updateMenuItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid menu update" },
        { status: 400 }
      );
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
      data: {
        ...(parsed.data.priceCents !== undefined ? { priceCents: parsed.data.priceCents } : {}),
        ...(parsed.data.description !== undefined ? { description: parsed.data.description } : {}),
        ...(parsed.data.isAvailable !== undefined ? { isAvailable: parsed.data.isAvailable } : {}),
      },
    });

    return NextResponse.json({ menuItem: updated });
  } catch (err) {
    console.error("PATCH /api/kitchen/menu error:", err);
    return NextResponse.json({ error: "Failed to update menu item" }, { status: 500 });
  }
}
