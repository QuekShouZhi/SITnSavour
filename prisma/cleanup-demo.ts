import { PrismaClient } from "@prisma/client";

/**
 * Removes demo user alex@sitnsavour.sg and demo orders SIT-1001 to SIT-1006
 * along with their order items, payments, payment events, and user sessions.
 *
 * Dry run by default! Pass --confirm to execute deletions.
 */
const prisma = new PrismaClient();

const DEMO_EMAIL = "alex@sitnsavour.sg";
const DEMO_ORDER_NUMBERS = [
  "SIT-1001",
  "SIT-1002",
  "SIT-1003",
  "SIT-1004",
  "SIT-1005",
  "SIT-1006",
];

async function main() {
  const confirmed = process.argv.includes("--confirm");
  console.log(
    confirmed
      ? "MODE: --confirm (WILL DELETE matching demo rows)"
      : "MODE: DRY RUN (no rows will be deleted; pass --confirm to apply)"
  );

  const demoUser = await prisma.user.findUnique({
    where: { email: DEMO_EMAIL },
    include: {
      _count: { select: { sessions: true, orders: true } },
    },
  });

  const demoOrders = await prisma.order.findMany({
    where: { orderNumber: { in: DEMO_ORDER_NUMBERS } },
    include: {
      _count: { select: { items: true, payments: true } },
      payments: {
        select: {
          id: true,
          _count: { select: { events: true } },
        },
      },
    },
  });

  const orderIds = demoOrders.map((o) => o.id);
  const paymentIds = demoOrders.flatMap((o) => o.payments.map((p) => p.id));
  const itemCount = demoOrders.reduce((s, o) => s + o._count.items, 0);
  const eventCount = demoOrders.reduce(
    (s, o) => s + o.payments.reduce((ps, p) => ps + p._count.events, 0),
    0
  );

  console.log("\nMatched demo data:");
  console.log(`- Demo user (${DEMO_EMAIL}): ${demoUser ? `1 user (${demoUser._count.sessions} session(s), ${demoUser._count.orders} total linked order(s))` : "0 (not found)"}`);
  console.log(`- Demo orders (SIT-1001..SIT-1006): ${demoOrders.length} (${demoOrders.map((o) => o.orderNumber).join(", ") || "none"})`);
  console.log(`  - Order items: ${itemCount}`);
  console.log(`  - Payments: ${paymentIds.length}`);
  console.log(`  - Payment events: ${eventCount}`);

  if (demoUser) {
    const nonDemoLinkedOrders = await prisma.order.count({
      where: {
        userId: demoUser.id,
        orderNumber: { notIn: DEMO_ORDER_NUMBERS },
      },
    });
    if (nonDemoLinkedOrders > 0) {
      console.log(
        `  - Note: ${nonDemoLinkedOrders} non-demo order(s) linked to ${DEMO_EMAIL} will have userId set to NULL (preserved).`
      );
    }
  }

  if (!confirmed) {
    console.log("\nDry run complete. Re-run with --confirm to delete these demo records.");
    return;
  }

  await prisma.$transaction(async (tx) => {
    if (paymentIds.length > 0) {
      await tx.paymentEvent.deleteMany({ where: { paymentId: { in: paymentIds } } });
      await tx.payment.deleteMany({ where: { id: { in: paymentIds } } });
    }
    if (orderIds.length > 0) {
      await tx.orderItem.deleteMany({ where: { orderId: { in: orderIds } } });
      await tx.order.deleteMany({ where: { id: { in: orderIds } } });
    }
    if (demoUser) {
      await tx.session.deleteMany({ where: { userId: demoUser.id } });
      await tx.user.delete({ where: { id: demoUser.id } });
    }
  });

  console.log("\nDemo cleanup complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
