import { z } from "zod";
import { day, id, idOrNull, listQuery, money, moneyOrZero, text, textOrNull } from "../../utils/schema.js";

export const STATUSES = ["DRAFT", "ORDERED", "PARTIALLY_RECEIVED", "RECEIVED", "CANCELLED"];

export const purchaseSchema = z.object({
  sellerName: text,
  purchaseDate: day,
  shippingCost: moneyOrZero,
  paymentFee: moneyOrZero,
  otherSharedCost: moneyOrZero,
  notes: textOrNull,
  items: z
    .array(
      z.object({
        cardVariantId: id,
        sourcingCandidateId: idOrNull,
        purchasePrice: money,
        directAcquisitionCost: moneyOrZero,
        notes: textOrNull,
      }),
    )
    .min(1, "Add at least one card")
    .max(200),
});
export const receiveSchema = z.object({ itemIds: z.array(id).min(1).max(200), receivedDate: day });
export const cancelItemSchema = z.object({ unrecoveredAmount: moneyOrZero });
export const purchaseQuery = listQuery.extend({ status: z.enum(STATUSES).optional() });
