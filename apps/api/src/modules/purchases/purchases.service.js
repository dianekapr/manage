import { db } from "../../services/db.js";
import { allocateSharedCost, finalHpp, sum } from "../../services/finance-calculator.js";
import { audit, conflict, found, nextNumber } from "../../services/records.js";
import { today } from "../../utils/date.js";
import { contains, orderBy, paginate } from "../../utils/list.js";
import { cardInclude } from "../catalog/catalog.service.js";

const include = {
  items: {
    orderBy: { lineNumber: "asc" },
    include: {
      cardVariant: { include: cardInclude },
      inventoryItem: { select: { id: true, sku: true, status: true } },
    },
  },
};

function withTotals(purchase) {
  const items = purchase.items.filter((i) => !i.cancelledAt);
  return {
    ...purchase,
    totals: {
      items: items.length,
      purchasePrice: sum(items.map((i) => i.purchasePrice)),
      sharedCost: sum([purchase.shippingCost, purchase.paymentFee, purchase.otherSharedCost]),
      totalCost: sum(items.map((i) => i.finalHpp)),
    },
  };
}

export async function getPurchase(id) {
  return withTotals(found(await db.purchase.findUnique({ where: { id }, include }), "Purchase"));
}

/** Serialises every change to one purchase, so repeated clicks cannot race. */
async function locked(tx, id) {
  await tx.$queryRaw`SELECT "id" FROM "Purchase" WHERE "id" = ${id} FOR UPDATE`;
  return found(
    await tx.purchase.findUnique({ where: { id }, include: { items: { orderBy: { lineNumber: "asc" } } } }),
    "Purchase",
  );
}

/** Recalculates shares and HPP for the items that are still coming. */
async function reallocate(tx, purchaseId) {
  const purchase = await locked(tx, purchaseId);
  const items = purchase.items.filter((i) => !i.cancelledAt);
  const shared = sum([purchase.shippingCost, purchase.paymentFee, purchase.otherSharedCost]);
  const shares = allocateSharedCost(shared, items.map((i) => i.purchasePrice));
  for (const [index, item] of items.entries()) {
    await tx.purchaseItem.update({
      where: { id: item.id },
      data: {
        allocatedSharedCost: shares[index],
        finalHpp: finalHpp(item.purchasePrice, item.directAcquisitionCost, shares[index]),
      },
    });
  }
}

async function checkCandidates(tx, items) {
  for (const item of items.filter((i) => i.sourcingCandidateId)) {
    const candidate = await tx.sourcingCandidate.findUnique({ where: { id: item.sourcingCandidateId } });
    if (candidate?.cardVariantId !== item.cardVariantId) {
      throw conflict("A linked sourcing candidate is for a different card");
    }
  }
}

const lines = (items, from = 0) =>
  items.map((item, index) => ({ ...item, lineNumber: from + index + 1, finalHpp: 0 }));

export async function createPurchase(userId, { items, ...header }) {
  const id = await db.$transaction(async (tx) => {
    await checkCandidates(tx, items);
    const purchaseNumber = await nextNumber(tx, "purchase", "PO");
    const created = await tx.purchase.create({
      data: { ...header, purchaseNumber, items: { create: lines(items) } },
    });
    await reallocate(tx, created.id);
    await audit(tx, userId, "CREATE", "Purchase", created.id, null, { ...header, items });
    return created.id;
  });
  return getPurchase(id);
}

export async function updatePurchase(userId, id, { items, ...header }) {
  await db.$transaction(async (tx) => {
    const before = await locked(tx, id);
    if (before.costsLockedAt || !["DRAFT", "ORDERED"].includes(before.status)) {
      throw conflict("Costs are locked once a card has been received");
    }
    await checkCandidates(tx, items);
    // Cancelled lines stay as history; the rest are replaced.
    await tx.purchaseItem.deleteMany({ where: { purchaseId: id, cancelledAt: null } });
    const kept = before.items.filter((i) => i.cancelledAt);
    const from = Math.max(0, ...kept.map((i) => i.lineNumber));
    await tx.purchase.update({ where: { id }, data: { ...header, items: { create: lines(items, from) } } });
    await reallocate(tx, id);
    await audit(tx, userId, "UPDATE", "Purchase", id, before, { ...header, items });
  });
  return getPurchase(id);
}

async function transition(userId, id, from, data, action) {
  await db.$transaction(async (tx) => {
    const before = await locked(tx, id);
    if (!from.includes(before.status)) {
      throw conflict(`A ${before.status.toLowerCase().replace("_", " ")} purchase cannot be changed this way`);
    }
    await tx.purchase.update({ where: { id }, data });
    await audit(tx, userId, action, "Purchase", id, { status: before.status }, data);
  });
  return getPurchase(id);
}

export const markOrdered = (userId, id) =>
  transition(userId, id, ["DRAFT"], { status: "ORDERED" }, "ORDER");

export const cancelPurchase = (userId, id) =>
  transition(userId, id, ["DRAFT", "ORDERED"], { status: "CANCELLED", cancelledAt: new Date() }, "CANCEL");

function statusAfter(items, current) {
  const open = items.filter((i) => !i.cancelledAt);
  if (open.length === 0) return "CANCELLED";
  const received = open.filter((i) => i.receivedDate).length;
  if (received === open.length) return "RECEIVED";
  return received ? "PARTIALLY_RECEIVED" : current;
}

export async function receiveItems(userId, id, { itemIds, receivedDate }) {
  if (receivedDate > today()) throw conflict("The received date cannot be in the future");
  await db.$transaction(async (tx) => {
    const purchase = await locked(tx, id);
    if (!["ORDERED", "PARTIALLY_RECEIVED", "RECEIVED"].includes(purchase.status)) {
      throw conflict("Mark the purchase as ordered before receiving it");
    }
    for (const itemId of new Set(itemIds)) {
      const item = found(purchase.items.find((i) => i.id === itemId), "Purchase item");
      if (item.cancelledAt) throw conflict("A cancelled item cannot be received");
      if (item.receivedDate) continue; // repeated action: already done
      await tx.purchaseItem.update({ where: { id: item.id }, data: { receivedDate } });
      await tx.inventoryItem.create({
        data: {
          sku: await nextNumber(tx, "sku", "PC"),
          cardVariantId: item.cardVariantId,
          purchaseItemId: item.id,
          purchasePrice: item.purchasePrice,
          allocatedAcquisitionCost: sum([item.directAcquisitionCost, item.allocatedSharedCost]),
          hpp: item.finalHpp,
          receivedDate,
        },
      });
      item.receivedDate = receivedDate;
      await audit(tx, userId, "RECEIVE", "PurchaseItem", item.id, null, { receivedDate });
    }
    await tx.purchase.update({
      where: { id },
      data: {
        status: statusAfter(purchase.items, purchase.status),
        costsLockedAt: purchase.costsLockedAt ?? new Date(),
      },
    });
  });
  return getPurchase(id);
}

/** For a card that will never arrive. Money not refunded becomes an expense. */
export async function cancelItem(userId, id, itemId, { unrecoveredAmount }) {
  await db.$transaction(async (tx) => {
    const purchase = await locked(tx, id);
    const item = found(purchase.items.find((i) => i.id === itemId), "Purchase item");
    if (item.cancelledAt || item.receivedDate || purchase.status === "CANCELLED") {
      throw conflict("Only an item that has not arrived can be cancelled");
    }
    item.cancelledAt = new Date();
    await tx.purchaseItem.update({
      where: { id: itemId },
      data: { cancelledAt: item.cancelledAt, allocatedSharedCost: 0, finalHpp: finalHpp(item.purchasePrice, item.directAcquisitionCost, 0) },
    });
    if (!purchase.costsLockedAt) await reallocate(tx, id);
    if (unrecoveredAmount > 0) {
      await tx.expense.create({
        data: {
          description: `Not refunded: ${purchase.purchaseNumber} line ${item.lineNumber}`,
          amount: unrecoveredAmount,
          category: "OTHER",
          expenseDate: today(),
        },
      });
    }
    const status = statusAfter(purchase.items, purchase.status);
    await tx.purchase.update({
      where: { id },
      data: { status, cancelledAt: status === "CANCELLED" ? new Date() : null },
    });
    await audit(tx, userId, "CANCEL_ITEM", "PurchaseItem", itemId, null, { unrecoveredAmount });
  });
  return getPurchase(id);
}

export async function listPurchases({ page, pageSize, sort, search, status }) {
  const result = await paginate(db.purchase, { page, pageSize }, {
    where: {
      status,
      ...(search && { OR: [{ sellerName: contains(search) }, { purchaseNumber: contains(search) }] }),
    },
    include,
    orderBy: orderBy(sort, { date: (d) => ({ purchaseDate: d }), seller: (d) => ({ sellerName: d }) }, "-date"),
  });
  return { ...result, data: result.data.map(withTotals) };
}

export const exportLines = () =>
  db.purchaseItem.findMany({
    include: { purchase: true, cardVariant: { include: cardInclude }, inventoryItem: true },
    orderBy: [{ purchase: { purchaseDate: "desc" } }, { lineNumber: "asc" }],
  });
