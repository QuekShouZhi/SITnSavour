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
    const cutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
    const deletedMessages = await prisma.chatMessage.deleteMany({
      where: { createdAt: { lt: cutoff } },
    });
    const deletedSessions = await prisma.chatSession.deleteMany({
      where: {
        startedAt: { lt: cutoff },
        messages: { none: {} },
      },
    });

    return NextResponse.json({
      ok: true,
      cutoff: cutoff.toISOString(),
      deletedMessages: deletedMessages.count,
      deletedSessions: deletedSessions.count,
    });
  } catch (err) {
    console.error("POST /api/cron/purge-chat error:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Purge failed" }, { status: 500 });
  }
}

export async function GET(req: Request) {
  return POST(req);
}
