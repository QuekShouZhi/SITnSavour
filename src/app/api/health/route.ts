import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAppEnv, validateEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    validateEnv();
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      status: "ok",
      appEnv: getAppEnv(),
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Health check failed:", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { status: "error", appEnv: getAppEnv() },
      { status: 503 }
    );
  }
}
