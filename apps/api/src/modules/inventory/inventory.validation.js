import { z } from "zod";
import { listQuery, moneyOrNull, textOrNull } from "../../utils/schema.js";

export const STATUSES = ["INCOMING", "AVAILABLE", "RESERVED", "SOLD", "DAMAGED", "RETURNED", "CANCELLED"];
export const CONDITIONS = ["MINT", "LIKE_NEW", "GOOD", "FAIR", "DAMAGED"];

export const inspectSchema = z.object({
  condition: z.enum(CONDITIONS, "Choose a condition"),
  conditionNotes: textOrNull,
  result: z.enum(["AVAILABLE", "DAMAGED"]),
});
export const updateSchema = z.object({
  condition: z.enum(CONDITIONS),
  conditionNotes: textOrNull,
  listingPrice: moneyOrNull,
});
export const statusSchema = z.object({ status: z.enum(["AVAILABLE", "DAMAGED", "CANCELLED"]) });
export const inventoryQuery = listQuery.extend({
  status: z.enum(STATUSES).optional(),
  condition: z.enum(CONDITIONS).optional(),
  memberId: z.string().optional(),
  eraId: z.string().optional(),
});
