import { db } from "../../services/db.js";
import { money } from "../../services/finance-calculator.js";
import { daysSince } from "../../utils/date.js";
import { cardInclude } from "../catalog/catalog.service.js";
import { getSummary } from "../finance/finance.service.js";

const HELD = { notIn: ["SOLD", "CANCELLED"] };
const BUCKETS = [
  ["0–30 days", 30],
  ["31–60 days", 60],
  ["61–90 days", 90],
  ["90+ days", Infinity],
];

/** `from`/`to` apply to spending and sales figures; stock figures are as of now. */
export async function getDashboard({ from, to }) {
  const [byStatus, value, awaiting, spending, candidates, purchases, held, sales, orders] = await Promise.all([
    db.inventoryItem.groupBy({ by: ["status"], _count: true }),
    db.inventoryItem.aggregate({ where: { status: HELD }, _sum: { hpp: true } }),
    db.purchaseItem.count({
      where: {
        receivedDate: null,
        cancelledAt: null,
        purchase: { status: { in: ["ORDERED", "PARTIALLY_RECEIVED"] } },
      },
    }),
    db.purchaseItem.aggregate({
      where: {
        cancelledAt: null,
        purchase: {
          status: { notIn: ["DRAFT", "CANCELLED"] },
          purchaseDate: { gte: from ?? undefined, lte: to ?? undefined },
        },
      },
      _sum: { finalHpp: true },
    }),
    db.sourcingCandidate.findMany({
      take: 5,
      orderBy: { createdAt: "desc" },
      include: { cardVariant: { include: cardInclude } },
    }),
    db.purchase.findMany({ take: 5, orderBy: { createdAt: "desc" } }),
    db.inventoryItem.findMany({
      where: { status: HELD },
      orderBy: [{ receivedDate: "asc" }, { sku: "asc" }],
      select: { id: true, sku: true, receivedDate: true, hpp: true, cardVariant: { include: cardInclude } },
    }),
    getSummary({ from, to }),
    db.order.findMany({
      take: 5,
      orderBy: { createdAt: "desc" },
      include: { inventoryItem: { select: { sku: true } } },
    }),
  ]);

  const counts = Object.fromEntries(byStatus.map((g) => [g.status, g._count]));
  const aging = BUCKETS.map(([label]) => ({ label, count: 0, value: money(0) }));
  for (const item of held) {
    const bucket = aging[BUCKETS.findIndex(([, max]) => daysSince(item.receivedDate) <= max)];
    bucket.count += 1;
    bucket.value = bucket.value.plus(item.hpp);
  }

  return {
    counts,
    inventoryQuantity: held.length,
    awaitingDelivery: awaiting,
    inventoryValue: money(value._sum.hpp),
    purchaseSpending: money(spending._sum.finalHpp),
    aging,
    recentCandidates: candidates,
    recentPurchases: purchases,
    recentOrders: orders,
    oldestStock: held.slice(0, 5).map((item) => ({ ...item, ageDays: daysSince(item.receivedDate) })),
    sales: {
      pendingOrders: sales.pendingOrders,
      revenue: sales.revenue,
      orderNetProfit: sales.orderNetProfit,
      businessProfit: sales.businessProfit,
    },
  };
}
