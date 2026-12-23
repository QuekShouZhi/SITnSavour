import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  generateTempPassword,
  hashPassword,
  requireRole,
  revokeAllUserSessions,
} from "@/lib/auth";

const createKitchenSchema = z.object({
  firstName: z.string().trim().min(1).max(50),
  lastName: z.string().trim().min(1).max(50),
  email: z.string().trim().email().toLowerCase(),
  phone: z
    .string()
    .trim()
    .regex(/^[89]\d{7}$/)
    .optional()
    .or(z.literal("")),
  merchantIds: z.array(z.string().min(1)).default([]),
});

const updateStaffSchema = z.object({
  userId: z.string().min(1),
  isActive: z.boolean().optional(),
  merchantIds: z.array(z.string().min(1)).optional(),
});

export async function GET() {
  const auth = await requireRole("ADMIN");
  if (auth.error) return auth.error;

  const staff = await prisma.user.findMany({
    where: { role: { in: ["KITCHEN", "ADMIN"] } },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      role: true,
      isActive: true,
      mustChangePassword: true,
      createdAt: true,
      merchantStaff: {
        include: {
          merchant: { select: { id: true, name: true, outlet: { select: { name: true } } } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ staff });
}

export async function POST(req: Request) {
  const auth = await requireRole("ADMIN");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = createKitchenSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const { firstName, lastName, email, phone, merchantIds } = parsed.data;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json({ error: "A user with this email already exists" }, { status: 409 });
    }

    const temporaryPassword = generateTempPassword();

    const user = await prisma.user.create({
      data: {
        firstName,
        lastName,
        email,
        phone: phone || null,
        passwordHash: hashPassword(temporaryPassword),
        role: "KITCHEN",
        isActive: true,
        mustChangePassword: true,
        ...(merchantIds.length > 0
          ? {
              merchantStaff: {
                createMany: {
                  data: [...new Set(merchantIds)].map((merchantId) => ({ merchantId })),
                  skipDuplicates: true,
                },
              },
            }
          : {}),
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        mustChangePassword: true,
      },
    });

    // Temporary password is returned ONCE in this response
    return NextResponse.json({ user, temporaryPassword }, { status: 201 });
  } catch (err) {
    console.error("POST /api/admin/staff error:", err);
    return NextResponse.json({ error: "Unable to create kitchen account" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const auth = await requireRole("ADMIN");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = updateStaffSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }

    const { userId, isActive, merchantIds } = parsed.data;
    if (userId === auth.user.id && isActive === false) {
      return NextResponse.json({ error: "You cannot deactivate your own account" }, { status: 400 });
    }

    await prisma.$transaction(async (tx) => {
      if (isActive !== undefined) {
        await tx.user.update({
          where: { id: userId },
          data: { isActive },
        });
      }

      if (merchantIds !== undefined) {
        await tx.merchantStaff.deleteMany({ where: { userId } });
        const unique = [...new Set(merchantIds)];
        if (unique.length > 0) {
          await tx.merchantStaff.createMany({
            data: unique.map((merchantId) => ({ userId, merchantId })),
            skipDuplicates: true,
          });
        }
      }
    });

    if (isActive === false) {
      await revokeAllUserSessions(userId);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("PATCH /api/admin/staff error:", err);
    return NextResponse.json({ error: "Unable to update staff account" }, { status: 500 });
  }
}
