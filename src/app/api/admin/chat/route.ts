import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { normalizeQuestion } from "@/lib/chat-utils";

const createFaqSchema = z.object({
  question: z.string().trim().min(3).max(200),
  category: z.string().trim().min(1).max(60).default("General"),
  sortOrder: z.number().int().min(0).max(999).optional(),
  isActive: z.boolean().default(true),
});

const updateFaqSchema = z.object({
  id: z.string().min(1),
  question: z.string().trim().min(3).max(200).optional(),
  category: z.string().trim().min(1).max(60).optional(),
  sortOrder: z.number().int().min(0).max(999).optional(),
  isActive: z.boolean().optional(),
});

export async function GET(req: Request) {
  const auth = await requireRole("ADMIN");
  if (auth.error) return auth.error;

  const { searchParams } = new URL(req.url);
  const days = searchParams.get("days") === "30" ? 30 : 7;
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const [userMessages, faqs] = await Promise.all([
    prisma.chatMessage.findMany({
      where: { role: "user", createdAt: { gte: since } },
      orderBy: { createdAt: "desc" },
      take: 500,
    }),
    prisma.chatFaq.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
  ]);

  const grouped = new Map<
    string,
    { normalized: string; sampleQuestion: string; count: number; unansweredCount: number }
  >();

  for (const msg of userMessages) {
    const norm = normalizeQuestion(msg.content);
    if (!norm) continue;
    const cur = grouped.get(norm) || {
      normalized: norm,
      sampleQuestion: msg.content,
      count: 0,
      unansweredCount: 0,
    };
    cur.count += 1;
    if (!msg.answered) cur.unansweredCount += 1;
    grouped.set(norm, cur);
  }

  const topQuestions = [...grouped.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, 20);

  const unansweredQuestions = [...grouped.values()]
    .filter((q) => q.unansweredCount > 0)
    .sort((a, b) => b.unansweredCount - a.unansweredCount)
    .slice(0, 20);

  return NextResponse.json({
    days,
    totalUserMessages: userMessages.length,
    topQuestions,
    unansweredQuestions,
    faqs,
  });
}

export async function POST(req: Request) {
  const auth = await requireRole("ADMIN");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = createFaqSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid FAQ" },
        { status: 400 }
      );
    }

    const maxOrder = await prisma.chatFaq.aggregate({ _max: { sortOrder: true } });
    const faq = await prisma.chatFaq.create({
      data: {
        question: parsed.data.question,
        category: parsed.data.category,
        sortOrder: parsed.data.sortOrder ?? (maxOrder._max.sortOrder ?? 0) + 1,
        isActive: parsed.data.isActive,
      },
    });

    return NextResponse.json({ faq }, { status: 201 });
  } catch (err) {
    console.error("POST /api/admin/chat error:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Unable to create FAQ (may already exist)" }, { status: 400 });
  }
}

export async function PATCH(req: Request) {
  const auth = await requireRole("ADMIN");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = updateFaqSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid FAQ update" }, { status: 400 });
    }

    const { id, ...data } = parsed.data;
    const faq = await prisma.chatFaq.update({ where: { id }, data });
    return NextResponse.json({ faq });
  } catch (err) {
    console.error("PATCH /api/admin/chat error:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Unable to update FAQ" }, { status: 500 });
  }
}
