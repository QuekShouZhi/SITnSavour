import { PrismaClient } from "@prisma/client";
import { catalogue } from "./data/catalogue";
import { IMG, STALL_COVERS } from "./data/images";

/**
 * Production-safe catalogue seed (db:seed).
 * Creates missing outlets, merchants and menu items ONLY — NEVER overwrites existing rows,
 * so edits made by kitchens or admins (prices, descriptions, sold-out flags, hours) are preserved.
 */
const prisma = new PrismaClient();
const TIMEZONE = "Asia/Singapore";

const slug = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const itemId = (merchantId: string, name: string) => `${merchantId}--${slug(name)}`;

async function seedCatalogue() {
  let outletsCreated = 0;
  let merchantsCreated = 0;
  let itemsCreated = 0;

  for (const [outletIdx, o] of catalogue.entries()) {
    const existingOutlet = await prisma.outlet.findUnique({
      where: { id: o.id },
      select: { id: true },
    });

    if (!existingOutlet) {
      await prisma.outlet.create({
        data: {
          id: o.id,
          name: o.name,
          type: o.type,
          address: o.address,
          timezone: TIMEZONE,
          latitude: o.latitude,
          longitude: o.longitude,
          imageUrl: o.image ? IMG[o.image] : null,
          sortOrder: outletIdx + 1,
        },
      });
      outletsCreated++;
    }

    for (const [merchantIdx, m] of o.merchants.entries()) {
      const existingMerchant = await prisma.merchant.findUnique({
        where: { id: m.id },
        select: { id: true },
      });

      if (!existingMerchant) {
        await prisma.merchant.create({
          data: {
            id: m.id,
            outletId: o.id,
            name: m.name,
            description: m.description,
            cuisine: m.cuisine,
            imageUrl: m.image ? IMG[m.image] : STALL_COVERS[merchantIdx % STALL_COVERS.length],
            opensAt: m.opensAt,
            closesAt: m.closesAt,
            takeawayFeeCents: m.takeawayFeeCents,
          },
        });
        merchantsCreated++;
      }

      const itemRows = m.items.map((i, position) => ({
        id: itemId(m.id, i.name),
        merchantId: m.id,
        name: i.name,
        description: i.description,
        priceCents: i.priceCents,
        category: i.category,
        dietaryTags: [...(m.halal ? ["Halal"] : []), ...(i.tags ?? [])],
        imageUrl: i.image ? IMG[i.image] : null,
        sortOrder: position + 1,
      }));

      // createMany with skipDuplicates inserts missing items without touching existing ones
      const result = await prisma.menuItem.createMany({
        data: itemRows,
        skipDuplicates: true,
      });
      itemsCreated += result.count;
    }
  }

  return { outletsCreated, merchantsCreated, itemsCreated };
}

const STARTER_FAQS = [
  { question: "What locations are open now?", category: "Locations", sortOrder: 1 },
  { question: "Show me Halal food under $7", category: "Dietary", sortOrder: 2 },
  { question: "What can I eat at SIT Punggol?", category: "Locations", sortOrder: 3 },
  { question: "Any vegetarian options?", category: "Dietary", sortOrder: 4 },
  { question: "What Korean or Japanese food is there?", category: "Cuisine", sortOrder: 5 },
  { question: "How do I pay with NETS QR?", category: "Payments", sortOrder: 6 },
];

async function seedFaqs() {
  const result = await prisma.chatFaq.createMany({
    data: STARTER_FAQS,
    skipDuplicates: true,
  });
  return result.count;
}

async function main() {
  console.log("Running catalogue & FAQ seed (create-if-missing only; existing rows are never overwritten)...");
  const { outletsCreated, merchantsCreated, itemsCreated } = await seedCatalogue();
  const faqsCreated = await seedFaqs();

  const [outlets, merchants, menuItems, faqs] = await Promise.all([
    prisma.outlet.count(),
    prisma.merchant.count(),
    prisma.menuItem.count(),
    prisma.chatFaq.count(),
  ]);

  console.log(
    `Created: ${outletsCreated} outlets, ${merchantsCreated} merchants, ${itemsCreated} menu items, ${faqsCreated} FAQs.`
  );
  console.log(
    `Totals in DB: ${outlets} outlets, ${merchants} merchants, ${menuItems} menu items, ${faqs} FAQs.`
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
