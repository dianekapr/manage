import { db } from "../../services/db.js";
import { evaluateSourcing } from "../../services/finance-calculator.js";
import { audit, conflict, found } from "../../services/records.js";
import { today } from "../../utils/date.js";
import { contains, orderBy, paginate } from "../../utils/list.js";
import { cardInclude, cardSearch } from "../catalog/catalog.service.js";
import { getSettings } from "../settings/settings.service.js";

const include = {
  cardVariant: { include: cardInclude },
  purchaseItems: {
    where: { cancelledAt: null, purchase: { status: { not: "CANCELLED" } } },
    select: { purchase: { select: { id: true, purchaseNumber: true } } },
  },
};

export async function preview(input) {
  return evaluateSourcing(input, await getSettings(), today());
}

async function evaluated(input) {
  const settings = await getSettings();
  const { warnings, meetsDemand, ...result } = evaluateSourcing(input, settings, today());
  return { ...input, ...result, minNetProfitUsed: settings.minNetProfit };
}

/** Warnings and the demand signal are derived on read, not stored. */
function present(candidate, settings) {
  const { meetsDemand, warnings } = evaluateSourcing(candidate, settings, today());
  return {
    ...candidate,
    meetsDemand,
    warnings,
    effectiveRecommendation: candidate.overrideRecommendation ?? candidate.recommendation,
  };
}

export async function getCandidate(id) {
  const record = found(await db.sourcingCandidate.findUnique({ where: { id }, include }), "Candidate");
  return present(record, await getSettings());
}

export async function createCandidate(userId, input) {
  const data = await evaluated(input);
  const record = await db.$transaction(async (tx) => {
    const created = await tx.sourcingCandidate.create({ data });
    await audit(tx, userId, "CREATE", "SourcingCandidate", created.id, null, created);
    return created;
  });
  return getCandidate(record.id);
}

/** Editing re-evaluates with today's settings, so any earlier override is cleared. */
export async function updateCandidate(userId, id, input) {
  const data = await evaluated(input);
  await db.$transaction(async (tx) => {
    const before = found(await tx.sourcingCandidate.findUnique({ where: { id } }), "Candidate");
    if (await tx.purchaseItem.count({ where: { sourcingCandidateId: id } })) {
      throw conflict("This candidate is on a purchase and can no longer be edited");
    }
    const after = await tx.sourcingCandidate.update({
      where: { id },
      data: { ...data, overrideRecommendation: null, overrideReason: null, overriddenAt: null },
    });
    await audit(tx, userId, "UPDATE", "SourcingCandidate", id, before, after);
  });
  return getCandidate(id);
}

export async function setOverride(userId, id, override) {
  await db.$transaction(async (tx) => {
    const before = found(await tx.sourcingCandidate.findUnique({ where: { id } }), "Candidate");
    const after = await tx.sourcingCandidate.update({
      where: { id },
      data: {
        overrideRecommendation: override?.recommendation ?? null,
        overrideReason: override?.reason ?? null,
        overriddenAt: override ? new Date() : null,
      },
    });
    await audit(tx, userId, "OVERRIDE", "SourcingCandidate", id, before, after);
  });
  return getCandidate(id);
}

function where({ search, recommendation, cardVariantId }) {
  const and = [];
  if (recommendation) {
    and.push({
      OR: [
        { overrideRecommendation: recommendation },
        { overrideRecommendation: null, recommendation },
      ],
    });
  }
  if (search) {
    and.push({
      OR: [{ sellerName: contains(search) }, { cardVariant: { OR: cardSearch(search) } }],
    });
  }
  return { cardVariantId, AND: and };
}

export async function listCandidates({ page, pageSize, sort, ...filters }) {
  const result = await paginate(db.sourcingCandidate, { page, pageSize }, {
    where: where(filters),
    include,
    orderBy: orderBy(
      sort,
      {
        researched: (d) => ({ researchDate: d }),
        price: (d) => ({ sellerPrice: d }),
        profit: (d) => ({ estimatedNetProfit: { sort: d, nulls: "last" } }),
      },
      "-researched",
    ),
  });
  const settings = await getSettings();
  return { ...result, data: result.data.map((row) => present(row, settings)) };
}

export const exportCandidates = () =>
  db.sourcingCandidate.findMany({ include, orderBy: { researchDate: "desc" } });
