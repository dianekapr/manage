import { readdir } from "node:fs/promises";
import sharp from "sharp";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { config } from "../src/config.js";
import { db } from "../src/services/db.js";
import { today } from "../src/utils/date.js";
import { toCsv } from "../src/utils/csv.js";
import { makeCard, resetDb, signedIn } from "./helpers.js";

let api;
let card;
const day = () => today().toISOString().slice(0, 10);

beforeEach(async () => {
  await resetDb();
  api = await signedIn();
  card = await makeCard(api);
});
afterAll(() => db.$disconnect());

const purchaseBody = (prices = [100000, 50000, 50000], extra = {}) => ({
  sellerName: "Seller",
  purchaseDate: day(),
  shippingCost: 10000,
  items: prices.map((purchasePrice) => ({ cardVariantId: card.id, purchasePrice })),
  ...extra,
});

async function ordered(prices, extra) {
  const { body } = await api.post("/purchases", purchaseBody(prices, extra));
  return (await api.post(`/purchases/${body.data.id}/order`)).body.data;
}
const receive = (purchase, itemIds) =>
  api.post(`/purchases/${purchase.id}/receive`, { itemIds, receivedDate: day() });

async function receivedItem() {
  const purchase = await ordered([30000]);
  await receive(purchase, [purchase.items[0].id]);
  return db.inventoryItem.findFirstOrThrow();
}

describe("catalog", () => {
  it("rejects the same card twice, ignoring case and spacing", async () => {
    const res = await api.post("/catalog/variants", {
      eraId: card.eraId,
      cardType: "ALBUM",
      name: "  version   a ",
    });
    expect(res.status).toBe(409);
  });
});

describe("sourcing", () => {
  const candidate = () => ({
    cardVariantId: card.id,
    sellerName: "Kim",
    sellerPrice: "30000",
    meanMarketPrice: "55000",
    comparableListingCount: 4,
    researchDate: day(),
    estimatedSellingPrice: "55000",
    estimatedSellingCosts: "6000",
  });

  it("stores the evaluation and keeps it when the threshold changes", async () => {
    const created = (await api.post("/sourcing", candidate())).body.data;
    expect(created).toMatchObject({ recommendation: "BUY", estimatedNetProfit: "19000" });
    const settings = (await api.get("/settings")).body.data;
    await api.put("/settings", { ...settings, minNetProfit: 50000 });
    const later = (await api.get(`/sourcing/${created.id}`)).body.data;
    expect(later).toMatchObject({ recommendation: "BUY", minNetProfitUsed: "14000" });
  });

  it("needs a reason to override and filters by the effective result", async () => {
    const { id } = (await api.post("/sourcing", candidate())).body.data;
    expect((await api.post(`/sourcing/${id}/override`, { recommendation: "SKIP" })).status).toBe(400);
    await api.post(`/sourcing/${id}/override`, { recommendation: "SKIP", reason: "Creased corner" });
    expect((await api.get("/sourcing?recommendation=SKIP")).body.meta.total).toBe(1);
    expect((await api.get("/sourcing?recommendation=BUY")).body.meta.total).toBe(0);
  });

  it("rejects fractional rupiah", async () => {
    const res = await api.post("/sourcing", { ...candidate(), sellerPrice: "30000.5" });
    expect(res.status).toBe(400);
  });
});

describe("purchases", () => {
  it("allocates shared cost exactly", async () => {
    const { body } = await api.post("/purchases", purchaseBody([1, 1, 1], { shippingCost: 10000 }));
    expect(body.data.items.map((i) => i.allocatedSharedCost)).toEqual(["3334", "3333", "3333"]);
    expect(body.data.totals.totalCost).toBe("10003");
  });

  it("creates one inventory item per received card, even when repeated", async () => {
    const purchase = await ordered();
    const ids = purchase.items.map((i) => i.id);
    const first = await receive(purchase, [ids[0]]);
    expect(first.body.data.status).toBe("PARTIALLY_RECEIVED");
    await Promise.all([receive(purchase, ids), receive(purchase, ids)]);
    expect(await db.inventoryItem.count()).toBe(3);
    const items = await db.inventoryItem.findMany({ orderBy: { sku: "asc" } });
    expect(items.map((i) => String(i.hpp))).toEqual(["105000", "52500", "52500"]);
    expect(new Set(items.map((i) => i.sku)).size).toBe(3);
    expect(items.every((i) => i.status === "INCOMING")).toBe(true);
  });

  it("locks costs at the first receipt", async () => {
    const purchase = await ordered();
    await receive(purchase, [purchase.items[0].id]);
    const res = await api.put(`/purchases/${purchase.id}`, purchaseBody([1]));
    expect(res.status).toBe(409);
    expect((await api.post(`/purchases/${purchase.id}/cancel`)).status).toBe(409);
  });

  it("cannot receive a draft", async () => {
    const { body } = await api.post("/purchases", purchaseBody());
    expect((await receive(body.data, [body.data.items[0].id])).status).toBe(409);
  });

  it("reallocates when an item is cancelled before any receipt", async () => {
    const purchase = await ordered();
    const res = await api.post(`/purchases/${purchase.id}/items/${purchase.items[0].id}/cancel`, {});
    expect(res.body.data.items.map((i) => i.allocatedSharedCost)).toEqual(["0", "5000", "5000"]);
    expect(await db.expense.count()).toBe(0);
  });

  it("keeps locked HPP and records lost money when a card never arrives", async () => {
    const purchase = await ordered();
    await receive(purchase, [purchase.items[0].id, purchase.items[1].id]);
    const res = await api.post(`/purchases/${purchase.id}/items/${purchase.items[2].id}/cancel`, {
      unrecoveredAmount: "20000",
    });
    expect(res.body.data.status).toBe("RECEIVED");
    expect(res.body.data.items[0].finalHpp).toBe("105000");
    expect(String((await db.expense.findFirstOrThrow()).amount)).toBe("20000");
  });
});

describe("inventory", () => {
  it("needs inspection before a card is available, then tracks listing", async () => {
    const item = await receivedItem();
    const url = `/inventory/${item.id}`;
    expect((await api.patch(url, { condition: "MINT", listingPrice: 1 })).status).toBe(409);
    expect((await api.post(`${url}/status`, { status: "AVAILABLE" })).status).toBe(409);
    await api.post(`${url}/inspect`, { condition: "MINT", result: "AVAILABLE" });
    const listed = await api.patch(url, { condition: "MINT", listingPrice: "55000" });
    expect(listed.body.data.listedAt).toBeTruthy();
    expect(listed.body.data.hpp).toBe("40000");
    const unlisted = await api.patch(url, { condition: "MINT", listingPrice: "" });
    expect(unlisted.body.data.listedAt).toBeNull();
  });

  it("values stock at HPP and drops written-off cards", async () => {
    const item = await receivedItem();
    expect((await api.get("/dashboard")).body.data).toMatchObject({
      inventoryValue: "40000",
      purchaseSpending: "40000",
      inventoryQuantity: 1,
    });
    await api.post(`/inventory/${item.id}/status`, { status: "CANCELLED" });
    expect((await api.get("/dashboard")).body.data.inventoryValue).toBe("0");
  });
});

describe("images", () => {
  const png = () =>
    sharp({ create: { width: 20, height: 30, channels: 3, background: "#700" } })
      .png()
      .toBuffer();
  const files = () => readdir(config.imageDir).catch(() => []);

  it("stores, serves only to the owner, replaces and deletes", async () => {
    const item = await receivedItem();
    const url = `/inventory/${item.id}/images/front`;
    const before = (await files()).length;
    expect((await api.upload(url, await png())).status).toBe(200);
    const first = (await db.inventoryItem.findFirstOrThrow()).frontImagePath;
    expect(first).toMatch(/^[0-9a-f-]{36}\.png$/);
    expect((await api.get(url)).headers["content-type"]).toBe("image/png");
    expect((await request(api.app).get(`/api${url}`)).status).toBe(401);

    await api.upload(url, await png(), "../../evil.png");
    expect(await files()).not.toContain(first);
    expect((await files()).length).toBe(before + 1);

    await api.delete(url);
    expect((await files()).length).toBe(before);
    expect((await api.get(url)).status).toBe(404);
  });

  it("judges the content, not the file name, and enforces the size limit", async () => {
    const item = await receivedItem();
    const url = `/inventory/${item.id}/images/back`;
    const fake = await api.upload(url, Buffer.from("<script>alert(1)</script>"), "card.png");
    expect(fake.status).toBe(400);
    const gif = await sharp(await png()).gif().toBuffer();
    expect((await api.upload(url, gif, "card.png")).status).toBe(400);
    const settings = (await api.get("/settings")).body.data;
    await api.put("/settings", { ...settings, maxUploadMb: 1 });
    expect((await api.upload(url, Buffer.alloc(1_100_000), "big.png")).status).toBe(413);
    expect((await api.upload(`/inventory/${item.id}/images/side`, await png())).status).toBe(404);
  });

  it("leaves no file behind when the record does not exist", async () => {
    const before = (await files()).length;
    expect((await api.upload("/inventory/missing/images/front", await png())).status).toBe(404);
    expect((await files()).length).toBe(before);
  });
});

describe("CSV export", () => {
  it("escapes quotes and neutralises formulas but keeps negative numbers", () => {
    const rows = [['=HYPERLINK("x")', -5000, "a,b"]];
    const csv = toCsv([["a", (r) => r[0]], ["b", (r) => r[1]], ["c", (r) => r[2]]], rows);
    expect(csv.split("\r\n")[1]).toBe(`"'=HYPERLINK(""x"")",-5000,"a,b"`);
  });

  it.each(["inventory", "purchases", "sourcing"])("exports %s", async (name) => {
    await receivedItem();
    const res = await api.get(`/${name}/export.csv`);
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("text/csv");
  });
});
