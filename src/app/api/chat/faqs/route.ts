import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { FALLBACK_FAQS } from "@/lib/chat-utils";

export async function GET() {
  try {
    const faqs = await prisma.chatFaq.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: { id: true, question: true, category: true, sortOrder: true },
      take: 6,
    });

    return NextResponse.json({
      faqs: faqs.length > 0 ? faqs : FALLBACK_FAQS,
    });
  } catch (err) {
    console.error("GET /api/chat/faqs error:", err instanceof Error ? err.message : err);
    return NextResponse.json({ faqs: FALLBACK_FAQS });
  }
}
