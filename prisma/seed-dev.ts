import { PrismaClient, OrderType, OrderStatus, PaymentMethod, PaymentStatus } from "@prisma/client";
import { randomBytes, scryptSync } from "crypto";

/**
 * Development-only seed (db:seed:dev).
 * Seeds the demo user (alex@sitnsavour.sg) and six demo orders (SIT-1001 to SIT-1006).
 * Refuses to run when APP_ENV is "uat" or "production" (or NODE_ENV is "production").
 */
const appEnv = (process.env.APP_ENV || "development").toLowerCase();
if (appEnv === "uat" || appEnv === "production" || process.env.NODE_ENV === "production") {
  console.error(
    `Refusing to run dev seed in APP_ENV="${appEnv}" / NODE_ENV="${process.env.NODE_ENV ?? ""}".`
  );
  process.exit(1);
}

const prisma = new PrismaClient();
const DEMO_EMAIL = "alex@sitnsavour.sg";

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

const slug = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const itemId = (merchantId: string, name: string) => `${merchantId}--${slug(name)}`;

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

async function main() {
  console.log(`Seeding development demo user and orders (APP_ENV=${appEnv})...`);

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

  let created = 0;
  for (const o of demoOrders) {
    const exists = await prisma.order.findUnique({
      where: { orderNumber: o.orderNumber },
      select: { id: true },
    });
    if (exists) continue;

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
    created++;
  }

  console.log(`Dev seed complete: created ${created} demo order(s) for ${DEMO_EMAIL}.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
