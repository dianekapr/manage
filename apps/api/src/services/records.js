import { AppError } from "../utils/errors.js";

export const audit = (tx, userId, action, entityType, entityId, before, after) =>
  tx.auditLog.create({
    data: {
      userId,
      action,
      entityType,
      entityId,
      before: before ? JSON.parse(JSON.stringify(before)) : undefined,
      after: after ? JSON.parse(JSON.stringify(after)) : undefined,
    },
  });

export async function nextNumber(tx, key, prefix) {
  const { value } = await tx.numberSequence.upsert({
    where: { key },
    create: { key, value: 1 },
    update: { value: { increment: 1 } },
  });
  return `${prefix}-${String(value).padStart(6, "0")}`;
}

export function found(record, what = "Record") {
  if (!record) throw new AppError(404, "NOT_FOUND", `${what} not found`);
  return record;
}

export const conflict = (message) => new AppError(409, "CONFLICT", message);
