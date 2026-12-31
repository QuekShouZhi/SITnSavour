import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { randomBytes, scryptSync, timingSafeEqual } from "crypto";
import type { Role } from "@prisma/client";
import { prisma } from "./prisma";

const SESSION_COOKIE = "sitnsavour_session";
const SESSION_DAYS = 14;

export interface AuthenticatedUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  role: Role;
  isActive: boolean;
  mustChangePassword: boolean;
  createdAt: Date;
  merchantIds: string[];
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const derived = scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return timingSafeEqual(derived, storedBuf);
}

export function generateTempPassword(): string {
  // 12-char unambiguous random temporary password
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$";
  const bytes = randomBytes(12);
  let out = "";
  for (let i = 0; i < 12; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);

  await prisma.session.create({
    data: { token, userId, expiresAt },
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    await prisma.session.deleteMany({ where: { token } });
  }
  cookieStore.delete(SESSION_COOKIE);
}

export async function revokeAllUserSessions(userId: string) {
  await prisma.session.deleteMany({ where: { userId } });
}

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { token },
    include: {
      user: {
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
            select: { merchantId: true },
          },
        },
      },
    },
  });

  if (!session) return null;

  if (session.expiresAt < new Date() || !session.user.isActive) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }

  return {
    id: session.user.id,
    firstName: session.user.firstName,
    lastName: session.user.lastName,
    email: session.user.email,
    phone: session.user.phone,
    role: session.user.role,
    isActive: session.user.isActive,
    mustChangePassword: session.user.mustChangePassword,
    createdAt: session.user.createdAt,
    merchantIds: session.user.merchantStaff.map((ms) => ms.merchantId),
  };
}

export async function requireUser(): Promise<
  { user: AuthenticatedUser; error?: never } | { user?: never; error: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      error: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
    };
  }
  return { user };
}

export async function requireRole(
  ...allowedRoles: Role[]
): Promise<{ user: AuthenticatedUser; error?: never } | { user?: never; error: NextResponse }> {
  const auth = await requireUser();
  if (auth.error) return auth;
  if (!allowedRoles.includes(auth.user.role)) {
    return {
      error: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }
  return { user: auth.user };
}

export async function requireMerchantAccess(
  merchantId: string
): Promise<{ user: AuthenticatedUser; error?: never } | { user?: never; error: NextResponse }> {
  const auth = await requireRole("KITCHEN", "ADMIN");
  if (auth.error) return auth;

  if (auth.user.role === "ADMIN") {
    return { user: auth.user };
  }

  if (!auth.user.merchantIds.includes(merchantId)) {
    return {
      error: NextResponse.json(
        { error: "You do not have access to this stall" },
        { status: 403 }
      ),
    };
  }

  return { user: auth.user };
}

export function canAccessOrder(
  order: { userId: string | null; merchantId: string; guestAccessToken: string | null },
  user: AuthenticatedUser | null,
  guestToken?: string | null
): boolean {
  if (user) {
    if (user.role === "ADMIN") return true;
    if (user.role === "KITCHEN" && user.merchantIds.includes(order.merchantId)) return true;
    if (order.userId && order.userId === user.id) return true;
  }
  if (guestToken && order.guestAccessToken) {
    const a = Buffer.from(guestToken, "utf8");
    const b = Buffer.from(order.guestAccessToken, "utf8");
    if (a.length === b.length && timingSafeEqual(a, b)) {
      return true;
    }
  }
  return false;
}
