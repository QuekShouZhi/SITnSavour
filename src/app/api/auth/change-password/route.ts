import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  createSession,
  hashPassword,
  requireUser,
  revokeAllUserSessions,
  verifyPassword,
} from "@/lib/auth";
import { enforceRateLimit } from "@/lib/rate-limit";

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(8, "New password must be at least 8 characters").max(128),
});

export async function POST(req: Request) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const limited = await enforceRateLimit(req, "change_password", `user:${auth.user.id}`);
  if (limited) return limited;

  try {
    const body = await req.json();
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const dbUser = await prisma.user.findUnique({ where: { id: auth.user.id } });
    if (
      !dbUser ||
      !dbUser.passwordHash ||
      !verifyPassword(parsed.data.currentPassword, dbUser.passwordHash)
    ) {
      return NextResponse.json({ error: "Current password is incorrect" }, { status: 401 });
    }

    await prisma.user.update({
      where: { id: auth.user.id },
      data: {
        passwordHash: hashPassword(parsed.data.newPassword),
        mustChangePassword: false,
      },
    });

    // End all existing sessions and issue a fresh one for this device
    await revokeAllUserSessions(auth.user.id);
    await createSession(auth.user.id);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Change password error:", err);
    return NextResponse.json({ error: "Unable to change password" }, { status: 500 });
  }
}
