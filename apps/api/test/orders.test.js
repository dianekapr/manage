import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "../src/services/db.js";
import { average, orderResult, percentOf } from "../src/services/finance-calculator.js";
import { today } from "../src/utils/date.js";
import { makeCard, resetDb, signedIn } from "./helpers.js";

let api;
let item;
const day = (offset = 0) => new Date(today().getTime() + offset * 86_400_000).toISOString().slice(0, 10);

/** A card bought for 40.000 all in, inspected and ready to sell. */
async function stockItem() {
  const card = await db.cardVariant.findFirst() ?? (await makeCard(api));
  const { body } = await api.post("/purchases", {
    sellerName: "Seller",
    purchaseDate: day(-10),
    shippingCost: 10000,
    items: [{ cardVariantId: card.id, purchasePrice: 30000 }],
  });
  await api.post(`/purchases/${body.data.id}/order`);
  await api.post(`/purchases/${body.data.id}/receive`, {
    itemIds: [body.data.items[0].id],
    receivedDate: day(-5),
  });
  const created = await db.inventoryItem.findFirstOrThrow({ orderBy: { sku: "desc" } });
  await api.post(`/inventory/${created.id}/inspect`, { condition: "MINT", result: "AVAILABLE" });
  return created;
}

const orderBody = (extra = {}) => ({
  inventoryItemId: item.id,
  channel: "SHOPEE",
  orderDate: day(-2),
  sellingPrice: "80000",
  discount: "5000",
  marketplaceFee: "4000",
  paymentFee: "1000",
  packagingCost: "2000",
  shippingSubsidy: "3000",
  otherSellingCost: "500",
  ...extra,
});
const itemStatus = async () => (await db.inventoryItem.findUnique({ where: { id: item.id } })).status;
const makeOrder = async (extra) => (await api.post("/orders", orderBody(extra))).body.data;

async function completed(extra, body = {}) {
  const order = await makeOrder(extra);
  await api.post(`/orders/${order.id}/confirm`);
  return (await api.post(`/orders/${order.id}/complete`, body)).body.data;
}
const summary = async (query = "") => (await api.get(`/finance/summary${query}`)).body.data;

beforeEach(async () => {
  await resetDb();
  api = await signedIn();
  item = await stockItem();
});
afterAll(() => db.$disconnect());

describe("order arithmetic", () => {
  it("can lose money and has no ROI at zero HPP", () => {
    const result = orderResult({ sellingPrice: 10000, discount: 0, paymentFee: 500 }, 40000);
    expect(String(result.netProfit)).toBe("-30500");
    expect(String(result.roi)).toBe("-76.25");
    expect(orderResult({ sellingPrice: 10000 }, 0).roi).toBeNull();
  });

  it("rounds percentages and averages half-up to whole rupiah", () => {
    expect(String(percentOf(75000, 6.5))).toBe("4875");
    expect(String(percentOf(100, 2.5))).toBe("3");
    expect(String(average(100, 8))).toBe("13");
    expect(average(0, 0)).toBeNull();
  });
});

describe("orders", () => {
  it("reserves the card and blocks a second active order", async () => {
    const order = await makeOrder();
    expect(order).toMatchObject({ status: "PENDING", orderNumber: "SO-000001" });
    expect(order.expected).toMatchObject({ revenue: "75000", netProfit: "24500" });
    expect(await itemStatus()).toBe("RESERVED");
    expect((await api.post("/orders", orderBody())).status).toBe(409);
    expect((await api.post(`/inventory/${item.id}/status`, { status: "CANCELLED" })).status).toBe(409);
  });

  it("creates only one order when two arrive together", async () => {
    const results = await Promise.all([api.post("/orders", orderBody()), api.post("/orders", orderBody())]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await db.order.count()).toBe(1);
  });

  it("returns the card to stock when cancelled, so it can be sold again", async () => {
    const order = await makeOrder();
    expect((await api.post(`/orders/${order.id}/cancel`)).body.data.status).toBe("CANCELLED");
    expect(await itemStatus()).toBe("AVAILABLE");
    expect((await api.post("/orders", orderBody())).status).toBe(201);
  });

  it("writes actual profit and ROI once, at completion", async () => {
    const order = await makeOrder();
    expect((await api.post(`/orders/${order.id}/complete`, {})).status).toBe(409);
    await api.post(`/orders/${order.id}/confirm`);
    const done = (await api.post(`/orders/${order.id}/complete`, {})).body.data;
    expect(done).toMatchObject({
      status: "COMPLETED",
      hppAtSale: "40000",
      revenue: "75000",
      netProfit: "24500",
      roi: "61.25",
    });
    expect(await itemStatus()).toBe("SOLD");
    expect((await api.post(`/orders/${order.id}/complete`, {})).status).toBe(409);
  });

  it("protects a completed order from later changes", async () => {
    const order = await completed();
    expect((await api.put(`/orders/${order.id}`, orderBody({ sellingPrice: "99000" }))).status).toBe(409);
    expect((await api.post(`/orders/${order.id}/cancel`)).status).toBe(409);
    await db.inventoryItem.update({ where: { id: item.id }, data: { hpp: 1 } });
    const paid = await api.patch(`/orders/${order.id}/payout`, { payoutStatus: "PAID", sellingPrice: 1 });
    expect(paid.body.data).toMatchObject({
      payoutStatus: "PAID",
      sellingPrice: "80000",
      hppAtSale: "40000",
      netProfit: "24500",
    });
  });

  it("rejects impossible discounts and dates", async () => {
    expect((await api.post("/orders", orderBody({ discount: "90000" }))).status).toBe(400);
    const order = await makeOrder();
    await api.post(`/orders/${order.id}/confirm`);
    for (const completedDate of [day(1), day(-3)]) {
      expect((await api.post(`/orders/${order.id}/complete`, { completedDate })).status).toBe(409);
    }
  });

  it("takes a refunded sale out of profit and brings the card back", async () => {
    const order = await completed();
    const res = await api.post(`/orders/${order.id}/refund`, { refundLoss: "6000" });
    expect(res.body.data).toMatchObject({ status: "REFUNDED", netProfit: "24500", refundLoss: "6000" });
    expect(await itemStatus()).toBe("RETURNED");
    expect(await summary()).toMatchObject({ revenue: "0", refundLosses: "6000", businessProfit: "-6000" });
    await api.post(`/inventory/${item.id}/inspect`, { condition: "GOOD", result: "AVAILABLE" });
    expect((await api.post("/orders", orderBody())).status).toBe(201);
  });

  it("suggests fees from the channel preset without storing them", async () => {
    const settings = (await api.get("/settings")).body.data;
    settings.feePresets.SHOPEE = { marketplaceFeePct: 6.5, paymentFee: 1000, packagingCost: 2000 };
    expect((await api.put("/settings", settings)).status).toBe(200);
    const res = await api.post("/orders/preview", orderBody());
    expect(res.body.data.suggested).toEqual({ marketplaceFee: "4875", paymentFee: 1000, packagingCost: 2000 });
  });
});

describe("finance", () => {
  const expense = (extra) => ({ description: "Ads", amount: "3000", category: "MARKETING", expenseDate: day(), ...extra });

  it("subtracts expenses once and keeps covered purchases out of profit", async () => {
    await completed();
    await api.post("/finance/expenses", expense());
    const sleeves = await api.post("/finance/expenses", expense({ category: "PACKAGING", amount: "50000" }));
    expect(sleeves.body.data.coveredByOrderCosts).toBe(true);
    expect(await summary()).toMatchObject({
      completedOrders: 1,
      revenue: "75000",
      orderNetProfit: "24500",
      expenses: "3000",
      coveredExpenses: "50000",
      businessProfit: "21500",
      averageSellingPrice: "75000",
      unpaidOrders: 1,
      unpaidRevenue: "75000",
    });
  });

  it("ignores voided expenses and will not edit them", async () => {
    const { id } = (await api.post("/finance/expenses", expense())).body.data;
    await api.post(`/finance/expenses/${id}/void`);
    expect((await summary()).businessProfit).toBe("0");
    expect((await api.put(`/finance/expenses/${id}`, expense())).status).toBe(409);
  });

  it("counts a written-off card as a loss", async () => {
    await api.post(`/inventory/${item.id}/status`, { status: "CANCELLED" });
    expect(await summary()).toMatchObject({ writeOffs: "40000", businessProfit: "-40000" });
  });

  it("limits figures to the chosen dates", async () => {
    await completed({}, { completedDate: day(-2) });
    expect((await summary(`?from=${day(-1)}`)).revenue).toBe("0");
    expect((await summary(`?to=${day(-2)}`)).revenue).toBe("75000");
    expect((await api.get(`/dashboard?from=${day(-1)}`)).body.data.sales.revenue).toBe("0");
  });

  it.each(["/orders", "/finance/expenses"])("exports %s", async (path) => {
    const res = await api.get(`${path}/export.csv`);
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("text/csv");
  });
});
