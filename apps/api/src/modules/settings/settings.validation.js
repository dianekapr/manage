import { z } from "zod";

export const CHANNELS = ["SHOPEE", "X", "INSTAGRAM", "DIRECT", "OTHER"];

const amount = z.coerce.number().int().min(0).max(999_999_999).default(0);
const preset = z
  .object({
    marketplaceFeePct: z.coerce.number().min(0).max(100).multipleOf(0.01).default(0),
    paymentFee: amount,
    packagingCost: amount,
  })
  .prefault({});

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
  feePresets: z.object(Object.fromEntries(CHANNELS.map((c) => [c, preset]))).prefault({}),
});
