import { z } from "zod";
import { day, dayOrNull, listQuery, money, text, textOrNull } from "../../utils/schema.js";

export const CATEGORIES = ["PACKAGING", "SHIPPING_SUPPLIES", "MARKETING", "OPERATIONAL", "PLATFORM", "OTHER"];
const COVERED_BY_DEFAULT = ["PACKAGING", "SHIPPING_SUPPLIES"];

export const expenseSchema = z
  .object({
    description: text,
    amount: money,
    category: z.enum(CATEGORIES, "Choose a category"),
    expenseDate: day,
    coveredByOrderCosts: z.boolean().optional(),
    notes: textOrNull,
  })
  .transform((e) => ({
    ...e,
    coveredByOrderCosts: e.coveredByOrderCosts ?? COVERED_BY_DEFAULT.includes(e.category),
  }));

export const periodQuery = z.object({ from: dayOrNull, to: dayOrNull });
export const expenseQuery = listQuery.extend({
  category: z.enum(CATEGORIES).optional(),
  from: dayOrNull,
  to: dayOrNull,
});
