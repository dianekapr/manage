import { z } from "zod";

const int = (min, max, fallback) => z.coerce.number().int().min(min).max(max).default(fallback);

/** One place for every setting, its limits and its default. */
export const settingsSchema = z.object({
  minNetProfit: int(0, 999_999_999, 14000),
  wishlistThreshold: int(0, 1_000_000, 50),
  minComparableListings: int(0, 1000, 3),
  maxResearchAgeDays: int(0, 3650, 30),
  maxMeanMedianGapPct: int(0, 1000, 25),
  maxNegotiationDiscountPct: int(0, 100, 30),
  maxUploadMb: int(1, 25, 8),
});
