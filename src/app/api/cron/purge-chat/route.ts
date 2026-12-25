import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function POST(req: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization");
  const authorizedByCron = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);

  if (!authorizedByCron) {
    const user = await getCurrentUser();
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  try {
    const now = new Date();
    const cutoff = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    const [deletedMessages, deletedSessions, deletedAuthSessions] = await Promise.all([
      prisma.chatMessage.deleteMany({
        where: { createdAt: { lt: cutoff } },
      }),
      prisma.chatSession.deleteMany({
        where: {
          startedAt: { lt: cutoff },
          messages: { none: {} },
        },
      }),
      prisma.session.deleteMany({
        where: { expiresAt: { lt: now } },
      }),
    ]);

    return NextResponse.json({
      ok: true,
      cutoff: cutoff.toISOString(),
      deletedMessages: deletedMessages.count,
      deletedSessions: deletedSessions.count,
      deletedAuthSessions: deletedAuthSessions.count,
    });
  } catch (err) {
    console.error("POST /api/cron/purge-chat error:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Purge failed" }, { status: 500 });
  }
}

export async function GET(req: Request) {
  return POST(req);
}
