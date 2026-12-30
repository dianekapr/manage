import { db } from "../../services/db.js";
import { orderResult, percentOf } from "../../services/finance-calculator.js";
import { audit, conflict, found, nextNumber } from "../../services/records.js";
import { today } from "../../utils/date.js";
import { contains, orderBy, paginate } from "../../utils/list.js";
import { cardInclude } from "../catalog/catalog.service.js";
import { getSettings } from "../settings/settings.service.js";

const include = {
  inventoryItem: {
    select: {
      id: true,
      sku: true,
      status: true,
      hpp: true,
      cardVariant: { include: cardInclude },
    },
  },
};

const OPEN = ["PENDING", "CONFIRMED", "SHIPPED"];

/** Open orders show what the profit would be; finished ones show what was recorded. */
const present = (order) => ({
  ...order,
  expected: OPEN.includes(order.status) ? orderResult(order, order.inventoryItem.hpp) : null,
});

export async function getOrder(id) {
  return present(found(await db.order.findUnique({ where: { id }, include }), "Order"));
}

export async function preview({ inventoryItemId, channel, ...amounts }) {
  const item = found(await db.inventoryItem.findUnique({ where: { id: inventoryItemId } }), "Inventory item");
  const preset = (await getSettings()).feePresets[channel];
  const revenue = orderResult(amounts, 0).revenue;
  return {
    hpp: item.hpp,
    ...orderResult(amounts, item.hpp),
    suggested: {
      marketplaceFee: percentOf(revenue, preset.marketplaceFeePct),
      paymentFee: preset.paymentFee,
      packagingCost: preset.packagingCost,
    },
  };
}

async function lockItem(tx, id) {
  await tx.$queryRaw`SELECT "id" FROM "InventoryItem" WHERE "id" = ${id} FOR UPDATE`;
  return found(await tx.inventoryItem.findUnique({ where: { id } }), "Inventory item");
}

export async function createOrder(userId, data) {
  const id = await db.$transaction(async (tx) => {
    const item = await lockItem(tx, data.inventoryItemId);
    if (item.status !== "AVAILABLE") {
      throw conflict(`${item.sku} cannot be ordered while it is ${item.status.toLowerCase()}`);
    }
    const orderNumber = await nextNumber(tx, "order", "SO");
    const order = await tx.order.create({ data: { ...data, orderNumber } });
    await tx.inventoryItem.update({ where: { id: item.id }, data: { status: "RESERVED" } });
    await audit(tx, userId, "CREATE", "Order", order.id, null, data);
    return order.id;
  });
  return getOrder(id);
}

/**
 * Every order change goes through here: it locks the order, checks its status,
 * and applies the order and inventory changes together.
 */
async function change(userId, id, allowedFrom, action, build) {
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${id} FOR UPDATE`;
    const before = found(await tx.order.findUnique({ where: { id } }), "Order");
    if (!allowedFrom.includes(before.status)) {
      throw conflict(`Not possible while the order is ${before.status.toLowerCase()}`);
    }
    const item = await lockItem(tx, before.inventoryItemId);
    const { order, inventory } = build(before, item);
    await tx.order.update({ where: { id }, data: order });
    if (inventory) await tx.inventoryItem.update({ where: { id: item.id }, data: inventory });
    await audit(tx, userId, action, "Order", id, before, order);
  });
  return getOrder(id);
}

export const updateOrder = (userId, id, data) =>
  change(userId, id, OPEN, "UPDATE", () => ({ order: data }));

export const confirm = (userId, id) =>
  change(userId, id, ["PENDING"], "CONFIRM", () => ({ order: { status: "CONFIRMED" } }));

export const ship = (userId, id) =>
  change(userId, id, ["CONFIRMED"], "SHIP", () => ({ order: { status: "SHIPPED" } }));

export const cancel = (userId, id) =>
  change(userId, id, OPEN, "CANCEL", () => ({
    order: { status: "CANCELLED", cancelledAt: new Date() },
    inventory: { status: "AVAILABLE" },
  }));

function businessDate(date, earliest, what) {
  const value = date ?? today();
  if (value > today()) throw conflict(`The ${what} date cannot be in the future`);
  if (value < earliest) throw conflict(`The ${what} date is before the order`);
  return value;
}

/** Writes the snapshot. These figures are never calculated again. */
export const complete = (userId, id, { completedDate }) =>
  change(userId, id, ["CONFIRMED", "SHIPPED"], "COMPLETE", (order, item) => {
    const completedAt = businessDate(completedDate, order.orderDate, "completion");
    return {
      order: { status: "COMPLETED", completedAt, hppAtSale: item.hpp, ...orderResult(order, item.hpp) },
      inventory: { status: "SOLD", soldAt: completedAt },
    };
  });

export const refund = (userId, id, { refundDate, refundLoss }) =>
  change(userId, id, ["COMPLETED"], "REFUND", (order) => ({
    order: {
      status: "REFUNDED",
      refundedAt: businessDate(refundDate, order.completedAt, "refund"),
      refundLoss,
    },
    inventory: { status: "RETURNED", soldAt: null, listedAt: null, listingPrice: null },
  }));

/** Payout and notes stay editable after completion; money does not. */
export const setPayout = (userId, id, data) =>
  change(userId, id, [...OPEN, "COMPLETED", "REFUNDED"], "PAYOUT", () => ({ order: data }));

const filters = ({ search, status, channel, payoutStatus }) => ({
  status,
  channel,
  payoutStatus,
  ...(search && {
    OR: [
      { orderNumber: contains(search) },
      { buyerReference: contains(search) },
      { inventoryItem: { sku: contains(search) } },
    ],
  }),
});

export async function listOrders({ page, pageSize, sort, ...query }) {
  const result = await paginate(db.order, { page, pageSize }, {
    where: filters(query),
    include,
    orderBy: orderBy(sort, { date: (d) => ({ orderDate: d }), price: (d) => ({ sellingPrice: d }) }, "-date"),
  });
  return { ...result, data: result.data.map(present) };
}

export const exportOrders = (query) =>
  db.order.findMany({ where: filters(query), include, orderBy: { orderNumber: "asc" } });
