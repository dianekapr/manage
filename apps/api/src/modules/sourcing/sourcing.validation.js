import { z } from "zod";
import { countOrNull, day, id, listQuery, money, moneyOrNull, moneyOrZero, text, textOrNull } from "../../utils/schema.js";

export const RECOMMENDATIONS = ["BUY", "NEGOTIATE", "SKIP", "REVIEW"];

const numbers = {
  sellerPrice: money,
  meanMarketPrice: moneyOrNull,
  medianMarketPrice: moneyOrNull,
  lowestListingPrice: moneyOrNull,
  comparableListingCount: countOrNull,
  wishedByCount: countOrNull,
  researchDate: day,
  estimatedAcquisitionCost: moneyOrZero,
  estimatedSellingPrice: moneyOrNull,
  estimatedSellingCosts: moneyOrZero,
};
export const previewSchema = z.object(numbers);
export const candidateSchema = z.object({
  cardVariantId: id,
  sellerName: text,
  sellerReference: textOrNull,
  notes: textOrNull,
  ...numbers,
});
export const overrideSchema = z.object({
  recommendation: z.enum(RECOMMENDATIONS),
  reason: z.string().trim().min(5, "Explain why (at least 5 characters)").max(500),
});
export const candidateQuery = listQuery.extend({
  recommendation: z.enum(RECOMMENDATIONS).optional(),
  cardVariantId: z.string().optional(),
});
