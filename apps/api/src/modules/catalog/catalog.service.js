import { db } from "../../services/db.js";
import { conflict, found } from "../../services/records.js";
import { contains, orderBy, paginate } from "../../utils/list.js";

export const cardInclude = { member: true, unit: true, era: true };

export async function lookups() {
  const [members, units, eras] = await Promise.all([
    db.member.findMany({ orderBy: { name: "asc" }, include: { units: true } }),
    db.unit.findMany({ orderBy: { name: "asc" } }),
    db.era.findMany({ orderBy: [{ releaseDate: "desc" }, { name: "asc" }] }),
  ]);
  return { members, units, eras };
}

const links = (unitIds) => unitIds.map((unitId) => ({ unitId }));

export const createMember = ({ unitIds, ...data }) =>
  db.member.create({ data: { ...data, units: { create: links(unitIds) } } });

export const updateMember = (id, { unitIds, ...data }) =>
  db.member.update({
    where: { id },
    data: { ...data, units: { deleteMany: {}, create: links(unitIds) } },
  });

export const createUnit = (data) => db.unit.create({ data });
export const updateUnit = (id, data) => db.unit.update({ where: { id }, data });
export const createEra = (data) => db.era.create({ data });
export const updateEra = (id, data) => db.era.update({ where: { id }, data });

const dedupeKey = (v) =>
  [v.memberId, v.unitId, v.eraId, v.cardType, v.name.toLowerCase().replace(/\s+/g, " ")]
    .map((part) => part ?? "")
    .join("|");

const duplicate = (error) => {
  if (error.code === "P2002") throw conflict("This card is already in the catalog");
  throw error;
};

export const createVariant = (data) =>
  db.cardVariant
    .create({ data: { ...data, dedupeKey: dedupeKey(data) }, include: cardInclude })
    .catch(duplicate);

export const updateVariant = (id, data) =>
  db.cardVariant
    .update({ where: { id }, data: { ...data, dedupeKey: dedupeKey(data) }, include: cardInclude })
    .catch(duplicate);

/** Only succeeds for a card nothing refers to; the database enforces that. */
export const deleteVariant = (id) => db.cardVariant.delete({ where: { id } });

export async function getVariant(id) {
  return found(
    await db.cardVariant.findUnique({
      where: { id },
      include: {
        ...cardInclude,
        _count: { select: { candidates: true, inventoryItems: true, purchaseItems: true } },
      },
    }),
    "Card",
  );
}

/** Shared by every screen that searches by card. */
export const cardSearch = (search) => [
  { name: contains(search) },
  { member: { name: contains(search) } },
  { unit: { name: contains(search) } },
  { era: { name: contains(search) } },
];

export function listVariants({ search, sort, memberId, unitId, eraId, cardType, ...page }) {
  return paginate(db.cardVariant, page, {
    where: { memberId, unitId, eraId, cardType, ...(search && { OR: cardSearch(search) }) },
    include: cardInclude,
    orderBy: orderBy(
      sort,
      {
        name: (d) => ({ name: d }),
        member: (d) => ({ member: { name: d } }),
        era: (d) => ({ era: { name: d } }),
        created: (d) => ({ createdAt: d }),
      },
      "-created",
    ),
  });
}
