import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { db } from "../src/services/db.js";

afterAll(() => db.$disconnect());

const rollback = new Error("rollback");
/** Runs inside a transaction that is always rolled back. */
const inTransaction = (work) =>
  expect(
    db.$transaction(async (tx) => {
      await work(tx);
      throw rollback;
    }),
  ).rejects;

async function makeItem(tx) {
  const id = randomUUID();
  const era = await tx.era.create({ data: { name: id } });
  const card = await tx.cardVariant.create({
    data: { eraId: era.id, cardType: "ALBUM", name: "x", dedupeKey: id },
  });
  const purchase = await tx.purchase.create({
    data: { purchaseNumber: id, sellerName: "s", purchaseDate: new Date() },
  });
  const line = await tx.purchaseItem.create({
    data: {
      purchaseId: purchase.id,
      lineNumber: 1,
      cardVariantId: card.id,
      purchasePrice: 1,
      finalHpp: 1,
    },
  });
  return tx.inventoryItem.create({
    data: {
      sku: id,
      cardVariantId: card.id,
      purchaseItemId: line.id,
      purchasePrice: 1,
      allocatedAcquisitionCost: 0,
      hpp: 1,
      receivedDate: new Date(),
    },
  });
}

const order = (inventoryItemId, extra = {}) => ({
  orderNumber: randomUUID(),
  inventoryItemId,
  channel: "X",
  orderDate: new Date(),
  sellingPrice: 100,
  ...extra,
});

describe("database constraints", () => {
  it("allows cancelled history but only one active order per card", async () => {
    let reachedSecond = false;
    await inTransaction(async (tx) => {
      const item = await makeItem(tx);
      await tx.order.create({ data: order(item.id, { status: "CANCELLED" }) });
      await tx.order.create({ data: order(item.id) });
      reachedSecond = true;
      await tx.order.create({ data: order(item.id) });
    }).toMatchObject({ code: "P2002" });
    expect(reachedSecond).toBe(true);
  });

  it("rejects a discount above the selling price", async () => {
    await inTransaction(async (tx) => {
      const item = await makeItem(tx);
      await tx.order.create({ data: order(item.id, { discount: 101 }) });
    }).toThrow(/Order_discount_range/);
  });

  it("rejects negative money", async () => {
    await inTransaction((tx) =>
      tx.expense.create({
        data: { description: "x", amount: -1, category: "OTHER", expenseDate: new Date() },
      }),
    ).toThrow(/Expense_amount_nonneg/);
  });
});
