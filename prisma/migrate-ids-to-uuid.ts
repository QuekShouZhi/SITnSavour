import { PrismaClient } from "@prisma/client";
import { randomUUID } from "crypto";
import { catalogue } from "./data/catalogue";
import { isUuid, menuItemUuid, merchantUuid, outletUuid, slug } from "./uuid-helper";

/**
 * Safely migrates all existing non-UUID primary keys across all 14 tables to valid UUIDs
 * inside a single atomic transaction, relying on PostgreSQL ON UPDATE CASCADE foreign keys.
 *
 * Catalogue outlets, merchants, and menu items receive deterministic UUID v5 IDs matching seed.ts.
 * All other non-UUID rows receive random UUID v4 IDs.
 */
const prisma = new PrismaClient();

const TABLES = [
  "users",
  "sessions",
  "merchant_staff",
  "outlets",
  "merchants",
  "menu_items",
  "orders",
  "order_items",
  "payments",
  "payment_events",
  "order_status_events",
  "chat_faqs",
  "chat_sessions",
  "chat_messages",
] as const;

function buildCatalogueMapping() {
  const map = new Map<string, string>();
  for (const o of catalogue) {
    map.set(`outlets:${o.id}`, outletUuid(o.id));
    for (const m of o.merchants) {
      map.set(`merchants:${m.id}`, merchantUuid(m.id));
      for (const item of m.items) {
        const legacyItemId = `${m.id}--${slug(item.name)}`;
        map.set(`menu_items:${legacyItemId}`, menuItemUuid(m.id, item.name));
      }
    }
  }
  return map;
}

async function main() {
  const catalogueMap = buildCatalogueMapping();
  const updatesByTable: Record<string, number> = {};

  await prisma.$transaction(
    async (tx) => {
      for (const table of TABLES) {
        const rows = await tx.$queryRawUnsafe<Array<{ id: string }>>(
          `SELECT "id" FROM "${table}"`
        );

        let updated = 0;
        for (const row of rows) {
          if (isUuid(row.id)) continue;

          const nextId = catalogueMap.get(`${table}:${row.id}`) ?? randomUUID();
          await tx.$executeRawUnsafe(
            `UPDATE "${table}" SET "id" = $1 WHERE "id" = $2`,
            nextId,
            row.id
          );
          updated++;
        }
        updatesByTable[table] = updated;
      }
    },
    { timeout: 60000 }
  );

  console.log("UUID migration summary (rows updated per table):");
  console.table(updatesByTable);

  // Verification pass: confirm 0 non-UUID rows remain anywhere
  const remaining: Record<string, number> = {};
  for (const table of TABLES) {
    const rows = await prisma.$queryRawUnsafe<Array<{ id: string }>>(
      `SELECT "id" FROM "${table}"`
    );
    remaining[table] = rows.filter((r) => !isUuid(r.id)).length;
  }

  console.log("Remaining non-UUID rows per table (should all be 0):");
  console.table(remaining);
}

main()
  .catch((e) => {
    console.error("UUID migration failed (transaction rolled back):", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
