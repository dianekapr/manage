import { db } from "../../services/db.js";
import { audit, conflict, found } from "../../services/records.js";
import { daysSince, today } from "../../utils/date.js";
import { contains, orderBy, paginate } from "../../utils/list.js";
import { cardInclude, cardSearch } from "../catalog/catalog.service.js";

const include = { cardVariant: { include: cardInclude } };

// File names stay on the server; the client only learns whether an image exists.
const present = ({ frontImagePath, backImagePath, ...item }) => ({
  ...item,
  hasFront: Boolean(frontImagePath),
  hasBack: Boolean(backImagePath),
  ageDays: daysSince(item.receivedDate),
});

export async function getItem(id) {
  const item = await db.inventoryItem.findUnique({
    where: { id },
    include: {
      ...include,
      purchaseItem: {
        include: { purchase: { select: { id: true, purchaseNumber: true, sellerName: true } } },
      },
      orders: {
        select: { id: true, orderNumber: true, status: true },
        orderBy: { createdAt: "desc" },
      },
    },
  });
  return present(found(item, "Inventory item"));
}

function filters({ search, status, condition, memberId, eraId }) {
  return {
    status,
    condition,
    ...((memberId || eraId) && { cardVariant: { memberId, eraId } }),
    ...(search && {
      OR: [{ sku: contains(search) }, { cardVariant: { OR: cardSearch(search) } }],
    }),
  };
}

const sorts = {
  received: (d) => ({ receivedDate: d }),
  // Oldest stock has the earliest received date.
  age: (d) => ({ receivedDate: d === "asc" ? "desc" : "asc" }),
  hpp: (d) => ({ hpp: d }),
  listing: (d) => ({ listingPrice: { sort: d, nulls: "last" } }),
  sku: (d) => ({ sku: d }),
};

export async function listItems({ page, pageSize, sort, ...query }) {
  const result = await paginate(db.inventoryItem, { page, pageSize }, {
    where: filters(query),
    include,
    orderBy: orderBy(sort, sorts, "-received"),
  });
  return { ...result, data: result.data.map(present) };
}

export const exportItems = async (query) =>
  (await db.inventoryItem.findMany({ where: filters(query), include, orderBy: { sku: "asc" } })).map(present);

/** Loads under a row lock, checks the status, updates and records the change. */
async function change(userId, id, allowedFrom, action, build) {
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "InventoryItem" WHERE "id" = ${id} FOR UPDATE`;
    const before = found(await tx.inventoryItem.findUnique({ where: { id } }), "Inventory item");
    if (!allowedFrom.includes(before.status)) {
      throw conflict(`Not possible while the card is ${before.status.toLowerCase()}`);
    }
    const data = build(before);
    await tx.inventoryItem.update({ where: { id }, data });
    await audit(tx, userId, action, "InventoryItem", id, before, data);
  });
  return getItem(id);
}

export const inspect = (userId, id, { result, ...data }) =>
  change(userId, id, ["INCOMING", "RETURNED", "DAMAGED"], "INSPECT", () => ({
    ...data,
    status: result,
  }));

export const updateItem = (userId, id, data) =>
  change(userId, id, ["AVAILABLE", "DAMAGED", "RETURNED", "RESERVED"], "UPDATE", (before) => ({
    ...data,
    listedAt: data.listingPrice === null ? null : (before.listedAt ?? new Date()),
  }));

const MANUAL = {
  AVAILABLE: ["DAMAGED"],
  DAMAGED: ["AVAILABLE"],
  CANCELLED: ["INCOMING", "AVAILABLE", "DAMAGED", "RETURNED"],
};

export const setStatus = (userId, id, { status }) =>
  change(userId, id, MANUAL[status], "STATUS", (before) => {
    if (status === "AVAILABLE" && !before.condition) throw conflict("Inspect the card first");
    return {
      status,
      ...(status !== "AVAILABLE" && { listedAt: null, listingPrice: null }),
      ...(status === "CANCELLED" && { writtenOffAt: today() }),
    };
  });
