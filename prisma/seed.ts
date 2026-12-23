import { PrismaClient, OrderType, OrderStatus, PaymentMethod, PaymentStatus } from "@prisma/client";
import { randomBytes, scryptSync } from "crypto";
import { catalogue } from "./data/catalogue";
import { IMG, STALL_COVERS } from "./data/images";

/**
 * Safe to re-run. It adds or updates the catalogue and the six SIT-100x demo orders,
 * and never deletes accounts, sessions or orders placed through the app.
 */
const prisma = new PrismaClient();

const TIMEZONE = "Asia/Singapore";
const DEMO_EMAIL = "alex@sitnsavour.sg";

// Outlets created by the first version of this seed, now replaced by the catalogue.
const LEGACY_OUTLETS = [
  "Koufu @ SIT Punggol Campus",
  "McDonald's @ Punggol Coast",
  "Food Canopy @ SIT Dover",
  "Subway @ One-North",
];

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

const slug = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const itemId = (merchantId: string, name: string) => `${merchantId}--${slug(name)}`;

async function seedCatalogue() {
  const items: { id: string; data: Parameters<typeof prisma.menuItem.create>[0]["data"] }[] = [];

  for (const o of catalogue) {
    const outletData = {
      name: o.name,
      type: o.type,
      address: o.address,
      timezone: TIMEZONE,
      latitude: o.latitude,
      longitude: o.longitude,
      imageUrl: o.image ? IMG[o.image] : null,
    };
    await prisma.outlet.upsert({
      where: { id: o.id },
      create: { id: o.id, ...outletData },
      update: outletData,
    });

    for (const [index, m] of o.merchants.entries()) {
      const merchantData = {
        outletId: o.id,
        name: m.name,
        description: m.description,
        cuisine: m.cuisine,
        imageUrl: m.image ? IMG[m.image] : STALL_COVERS[index % STALL_COVERS.length],
        opensAt: m.opensAt,
        closesAt: m.closesAt,
        takeawayFeeCents: m.takeawayFeeCents,
      };
      await prisma.merchant.upsert({
        where: { id: m.id },
        create: { id: m.id, ...merchantData },
        update: merchantData,
      });

      m.items.forEach((i, position) => {
        const id = itemId(m.id, i.name);
        items.push({
          id,
          data: {
            id,
            merchantId: m.id,
            name: i.name,
            description: i.description,
            priceCents: i.priceCents,
            category: i.category,
            dietaryTags: [...(m.halal ? ["Halal"] : []), ...(i.tags ?? [])],
            imageUrl: i.image ? IMG[i.image] : null,
            sortOrder: position + 1,
          },
        });
      });
    }
  }

  // Small parallel batches keep this quick over the network without exhausting the pool.
  // isAvailable is left alone on update, so "sold out" toggles survive a re-seed.
  for (let i = 0; i < items.length; i += 5) {
    await Promise.all(
      items
        .slice(i, i + 5)
        .map(({ id, data }) =>
          prisma.menuItem.upsert({ where: { id }, create: data, update: data })
        )
    );
  }

  return items.length;
}

/** Removes the old demo outlets. Any stall with real orders is hidden instead of deleted. */
async function retireLegacyOutlets() {
  const outlets = await prisma.outlet.findMany({
    where: { name: { in: LEGACY_OUTLETS } },
    include: { merchants: { include: { _count: { select: { orders: true } } } } },
  });

  let hidden = 0;
  for (const outlet of outlets) {
    for (const merchant of outlet.merchants) {
      if (merchant._count.orders > 0) {
        await prisma.merchant.update({ where: { id: merchant.id }, data: { isActive: false } });
        await prisma.menuItem.updateMany({
          where: { merchantId: merchant.id },
          data: { isAvailable: false },
        });
        hidden++;
      } else {
        await prisma.merchant.delete({ where: { id: merchant.id } });
      }
    }
    if (outlet.merchants.every((m) => m._count.orders === 0)) {
      await prisma.outlet.delete({ where: { id: outlet.id } });
    }
  }
  return hidden;
}

interface DemoOrder {
  orderNumber: string;
  merchantId: string;
  type: OrderType;
  status: OrderStatus;
  method: PaymentMethod;
  hoursAgo: number;
  items: { name: string; qty: number; remarks?: string }[];
}

const demoOrders: DemoOrder[] = [
  {
    orderNumber: "SIT-1001", merchantId: "sit-drinks", type: OrderType.DINE_IN,
    status: OrderStatus.COMPLETED, method: PaymentMethod.NETS_QR, hoursAgo: 26,
    items: [{ name: "Kopi C", qty: 2, remarks: "less sweet" }, { name: "Kaya Butter Toast Set", qty: 1 }],
  },
  {
    orderNumber: "SIT-1002", merchantId: "sit-japanese", type: OrderType.TAKEAWAY,
    status: OrderStatus.COMPLETED, method: PaymentMethod.STRIPE, hoursAgo: 18,
    items: [{ name: "Chicken Katsu Curry Rice", qty: 1, remarks: "extra curry" }],
  },
  {
    orderNumber: "SIT-1003", merchantId: "jollibee-pcm", type: OrderType.TAKEAWAY,
    status: OrderStatus.COMPLETED, method: PaymentMethod.STRIPE, hoursAgo: 5,
    items: [{ name: "2 Pcs Chickenjoy Meal", qty: 1 }, { name: "Peach Mango Pie", qty: 1 }],
  },
  {
    orderNumber: "SIT-1004", merchantId: "sit-drinks", type: OrderType.DINE_IN,
    status: OrderStatus.PREPARING, method: PaymentMethod.NETS_QR, hoursAgo: 0.4,
    items: [{ name: "Iced Milo", qty: 2, remarks: "less ice" }],
  },
  {
    orderNumber: "SIT-1005", merchantId: "sit-ytf", type: OrderType.DINE_IN,
    status: OrderStatus.PAID, method: PaymentMethod.STRIPE, hoursAgo: 0.2,
    items: [{ name: "Laksa Yong Tau Foo", qty: 1, remarks: "extra spicy" }],
  },
  {
    orderNumber: "SIT-1006", merchantId: "mx-tian-tian", type: OrderType.TAKEAWAY,
    status: OrderStatus.READY, method: PaymentMethod.NETS_QR, hoursAgo: 0.8,
    items: [{ name: "Hainanese Chicken Rice", qty: 2, remarks: "more chilli" }],
  },
];

/** App orders always end in a letter (e.g. SIT-1234K), so these numbers are only ever demo data. */
async function clearDemoOrders() {
  const where = { order: { orderNumber: { in: demoOrders.map((o) => o.orderNumber) } } };
  await prisma.paymentEvent.deleteMany({ where: { payment: where } });
  await prisma.payment.deleteMany({ where });
  await prisma.order.deleteMany({ where: where.order });
}

async function seedDemoOrders() {
  const user = await prisma.user.upsert({
    where: { email: DEMO_EMAIL },
    update: {},
    create: {
      firstName: "Alex",
      lastName: "Tan",
      email: DEMO_EMAIL,
      phone: "91234567",
      passwordHash: hashPassword("password123"),
    },
  });

  for (const o of demoOrders) {
    const merchant = await prisma.merchant.findUniqueOrThrow({
      where: { id: o.merchantId },
      include: { menuItems: true },
    });
    const lines = o.items.map(({ name, qty, remarks }) => {
      const menuItem = merchant.menuItems.find((m) => m.id === itemId(o.merchantId, name));
      if (!menuItem) throw new Error(`Demo order ${o.orderNumber}: "${name}" is not on the menu`);
      return {
        menuItemId: menuItem.id,
        name: menuItem.name,
        unitPriceCents: menuItem.priceCents,
        quantity: qty,
        lineTotalCents: menuItem.priceCents * qty,
        remarks: remarks ?? null,
      };
    });

    const isTakeaway = o.type === OrderType.TAKEAWAY;
    const isStripe = o.method === PaymentMethod.STRIPE;
    const subtotalCents = lines.reduce((sum, l) => sum + l.lineTotalCents, 0);
    const takeawayFeeCents = isTakeaway ? merchant.takeawayFeeCents : 0;
    const totalCents = subtotalCents + takeawayFeeCents;
    const createdAt = new Date(Date.now() - o.hoursAgo * 60 * 60 * 1000);

    await prisma.order.create({
      data: {
        orderNumber: o.orderNumber,
        type: o.type,
        status: o.status,
        pickupTime: isTakeaway ? new Date(createdAt.getTime() + 20 * 60 * 1000) : null,
        contactEmail: user.email,
        contactPhone: user.phone,
        currency: "SGD",
        subtotalCents,
        takeawayFeeCents,
        totalCents,
        createdAt,
        userId: user.id,
        merchantId: merchant.id,
        items: { create: lines },
        payments: {
          create: {
            method: o.method,
            status: PaymentStatus.SUCCEEDED,
            amountCents: totalCents,
            currency: "SGD",
            cardBrand: isStripe ? "visa" : null,
            cardLast4: isStripe ? "4242" : null,
            netsRetrievalRef: isStripe ? null : `NETS-SEED-${o.orderNumber}`,
            paidAt: createdAt,
            createdAt,
          },
        },
      },
    });
  }
}

async function main() {
  console.log("Seeding SITnSavour (existing accounts and orders are kept)...");

  const itemCount = await seedCatalogue();
  await clearDemoOrders();
  const hidden = await retireLegacyOutlets();
  await seedDemoOrders();

  const merchantCount = catalogue.reduce((n, o) => n + o.merchants.length, 0);
  console.log(
    `Done: ${catalogue.length} outlets, ${merchantCount} merchants, ${itemCount} menu items, ${demoOrders.length} demo orders.`
  );
  if (hidden > 0) console.log(`${hidden} old demo stall(s) with real orders were hidden, not deleted.`);
  console.log(`Demo login: ${DEMO_EMAIL} / password123`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
