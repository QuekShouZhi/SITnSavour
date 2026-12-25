import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";

/**
 * Returns today's date in Asia/Singapore as "YYYYMMDD".
 */
export function getSgDateKey(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Singapore",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}${month}${day}`;
}

export function formatDailyOrderNumber(dateKey: string, seq: number): string {
  return `SIT-${dateKey}-${String(seq).padStart(3, "0")}`;
}

/**
 * Atomically increments today's (SGT) counter in PostgreSQL and returns a unique
 * order number in the format SIT-YYYYMMDD-001. Resets to 001 each midnight SGT.
 */
export async function nextDailyOrderNumber(
  tx?: Prisma.TransactionClient
): Promise<string> {
  const dateKey = getSgDateKey();
  const client = tx ?? prisma;

  const rows = await client.$queryRaw<Array<{ seq: number }>>`
    INSERT INTO "daily_order_counters" ("dateKey", "seq", "updatedAt")
    VALUES (${dateKey}, 1, NOW())
    ON CONFLICT ("dateKey")
    DO UPDATE SET "seq" = "daily_order_counters"."seq" + 1, "updatedAt" = NOW()
    RETURNING "seq"
  `;

  const seq = rows[0]?.seq;
  if (!seq) {
    throw new Error("Failed to allocate daily order sequence number");
  }

  return formatDailyOrderNumber(dateKey, seq);
}
