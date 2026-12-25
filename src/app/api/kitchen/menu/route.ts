import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireMerchantAccess } from "@/lib/auth";

const createMenuItemSchema = z.object({
  merchantId: z.string().min(1),
  name: z.string().trim().min(1, "Item name is required").max(120),
  category: z.string().trim().min(1, "Category is required").max(60),
  priceCents: z.number().int().min(10, "Price must be at least $0.10").max(50000),
  description: z.string().trim().max(300).nullable().optional(),
  dietaryTags: z.array(z.string().trim().min(1).max(30)).max(8).default([]),
  imageUrl: z.string().trim().url("Image URL must be a valid URL").nullable().optional().or(z.literal("")),
});

const updateMenuItemSchema = z.object({
  menuItemId: z.string().min(1),
  name: z.string().trim().min(1).max(120).optional(),
  category: z.string().trim().min(1).max(60).optional(),
  priceCents: z.number().int().min(10).max(50000).optional(),
  description: z.string().trim().max(300).nullable().optional(),
  dietaryTags: z.array(z.string().trim().min(1).max(30)).max(8).optional(),
  imageUrl: z.string().trim().url("Image URL must be a valid URL").nullable().optional().or(z.literal("")),
  isAvailable: z.boolean().optional(),
});

const deleteMenuItemSchema = z.object({
  menuItemId: z.string().min(1),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = createMenuItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid menu item payload" },
        { status: 400 }
      );
    }

    const auth = await requireMerchantAccess(parsed.data.merchantId);
    if (auth.error) return auth.error;

    const menuItem = await prisma.menuItem.create({
      data: {
        merchantId: parsed.data.merchantId,
        name: parsed.data.name,
        category: parsed.data.category,
        priceCents: parsed.data.priceCents,
        description: parsed.data.description || null,
        dietaryTags: parsed.data.dietaryTags,
        imageUrl: parsed.data.imageUrl ? parsed.data.imageUrl : null,
        isAvailable: true,
      },
    });

    return NextResponse.json({ menuItem }, { status: 201 });
  } catch (err) {
    console.error("POST /api/kitchen/menu error:", err);
    return NextResponse.json({ error: "Failed to create menu item" }, { status: 500 });
  }
}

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
        ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
        ...(parsed.data.category !== undefined ? { category: parsed.data.category } : {}),
        ...(parsed.data.priceCents !== undefined ? { priceCents: parsed.data.priceCents } : {}),
        ...(parsed.data.description !== undefined ? { description: parsed.data.description } : {}),
        ...(parsed.data.dietaryTags !== undefined ? { dietaryTags: parsed.data.dietaryTags } : {}),
        ...(parsed.data.imageUrl !== undefined
          ? { imageUrl: parsed.data.imageUrl ? parsed.data.imageUrl : null }
          : {}),
        ...(parsed.data.isAvailable !== undefined ? { isAvailable: parsed.data.isAvailable } : {}),
      },
    });

    return NextResponse.json({ menuItem: updated });
  } catch (err) {
    console.error("PATCH /api/kitchen/menu error:", err);
    return NextResponse.json({ error: "Failed to update menu item" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const body = await req.json();
    const parsed = deleteMenuItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "menuItemId is required" }, { status: 400 });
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

    await prisma.menuItem.delete({ where: { id: existing.id } });
    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error("DELETE /api/kitchen/menu error:", err);
    return NextResponse.json({ error: "Failed to delete menu item" }, { status: 500 });
  }
}
