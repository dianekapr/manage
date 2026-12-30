// The only place money is calculated. Everything is Prisma Decimal, whole rupiah.
import prismaClient from "@prisma/client";

const { Decimal } = prismaClient.Prisma;

export const money = (value) => new Decimal(value ?? 0);
export const sum = (values) => values.reduce((total, v) => total.plus(v ?? 0), money(0));

/** Percentage with 2 decimals, or null when there is nothing to divide by. */
export function roi(netProfit, hpp) {
  if (netProfit === null || money(hpp).isZero()) return null;
  return money(netProfit).times(100).dividedBy(hpp).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

/**
 * Splits a shared cost in proportion to purchase price (largest remainder).
 * The shares always add up to the shared cost. Ties go to the earlier line.
 */
export function allocateSharedCost(sharedCost, prices) {
  if (prices.length === 0) return [];
  const total = money(sharedCost);
  const weights = prices.map(money);
  let weightTotal = sum(weights);
  if (weightTotal.isZero()) {
    weights.fill(money(1));
    weightTotal = money(weights.length);
  }
  const parts = weights.map((weight, index) => {
    // Multiply before dividing so exact shares stay exact.
    const scaled = total.times(weight);
    const share = scaled.dividedToIntegerBy(weightTotal);
    return { index, share, remainder: scaled.minus(share.times(weightTotal)) };
  });
  let left = total.minus(sum(parts.map((p) => p.share))).toNumber();
  const order = [...parts].sort(
    (a, b) => b.remainder.comparedTo(a.remainder) || a.index - b.index,
  );
  for (const part of order) {
    if (left <= 0) break;
    part.share = part.share.plus(1);
    left -= 1;
  }
  return parts.map((p) => p.share);
}

export const finalHpp = (purchasePrice, directCost, sharedCost) =>
  sum([purchasePrice, directCost, sharedCost]);

const present = (value) => value !== null && value !== undefined;
const daysBetween = (from, to) => Math.floor((to - from) / 86_400_000);

/**
 * input: money fields plus comparableListingCount, wishedByCount, researchDate (Date).
 * settings: see modules/settings. today: Date at UTC midnight.
 */
export function evaluateSourcing(input, settings, today) {
  const estimatedHpp = sum([input.sellerPrice, input.estimatedAcquisitionCost]);
  const hasPrice = present(input.estimatedSellingPrice);
  const costs = money(input.estimatedSellingCosts);
  const estimatedNetProfit = hasPrice
    ? money(input.estimatedSellingPrice).minus(estimatedHpp).minus(costs)
    : null;
  const maxSellerPrice = hasPrice
    ? money(input.estimatedSellingPrice)
        .minus(costs)
        .minus(money(input.estimatedAcquisitionCost))
        .minus(settings.minNetProfit)
    : null;

  const mean = present(input.meanMarketPrice) ? money(input.meanMarketPrice) : null;
  const reviewReasons = [];
  if (!mean) reviewReasons.push("Mean market price is missing");
  if (!hasPrice) reviewReasons.push("Estimated selling price is missing");
  if ((input.comparableListingCount ?? 0) < settings.minComparableListings) {
    reviewReasons.push(`Fewer than ${settings.minComparableListings} comparable listings`);
  }
  if (daysBetween(input.researchDate, today) > settings.maxResearchAgeDays) {
    reviewReasons.push(`Research is more than ${settings.maxResearchAgeDays} days old`);
  }
  if (mean && !mean.isZero() && present(input.medianMarketPrice)) {
    const gap = money(input.medianMarketPrice).minus(mean).abs().times(100);
    if (gap.greaterThan(mean.times(settings.maxMeanMedianGapPct))) {
      reviewReasons.push(`Median differs from mean by more than ${settings.maxMeanMedianGapPct}%`);
    }
  }

  let recommendation;
  let reasons;
  if (reviewReasons.length) {
    recommendation = "REVIEW";
    reasons = reviewReasons;
  } else if (estimatedNetProfit.greaterThanOrEqualTo(settings.minNetProfit)) {
    recommendation = "BUY";
    reasons = ["Estimated net profit meets the minimum"];
  } else if (
    maxSellerPrice.greaterThan(0) &&
    maxSellerPrice
      .times(100)
      .greaterThanOrEqualTo(
        money(input.sellerPrice).times(100 - settings.maxNegotiationDiscountPct),
      )
  ) {
    recommendation = "NEGOTIATE";
    reasons = ["A lower seller price would reach the minimum profit"];
  } else {
    recommendation = "SKIP";
    reasons = ["The minimum profit is out of reach at a realistic price"];
  }

  const warnings = [];
  if (mean && hasPrice && money(input.estimatedSellingPrice).greaterThan(mean)) {
    warnings.push("Estimated selling price is above the market mean");
  }

  return {
    estimatedHpp,
    estimatedNetProfit,
    estimatedRoi: roi(estimatedNetProfit, estimatedHpp),
    maxSellerPrice,
    recommendation,
    reasons,
    warnings,
    // Demand signal only; it never changes the recommendation.
    meetsDemand: present(input.wishedByCount)
      ? input.wishedByCount > settings.wishlistThreshold
      : null,
  };
}

/** A percentage of an amount, rounded half-up to whole rupiah. */
export const percentOf = (amount, pct) =>
  money(amount).times(pct).dividedBy(100).toDecimalPlaces(0, Decimal.ROUND_HALF_UP);

export const SELLING_COSTS = [
  "marketplaceFee",
  "paymentFee",
  "packagingCost",
  "shippingSubsidy",
  "otherSellingCost",
];

/** Revenue, profit and ROI of one order. */
export function orderResult(order, hpp) {
  const revenue = money(order.sellingPrice).minus(money(order.discount));
  const netProfit = revenue.minus(money(hpp)).minus(sum(SELLING_COSTS.map((key) => order[key])));
  return { revenue, netProfit, roi: roi(netProfit, hpp) };
}

export const businessProfit = ({ orderNetProfit, expenses, refundLosses, writeOffs }) =>
  money(orderNetProfit).minus(money(expenses)).minus(money(refundLosses)).minus(money(writeOffs));

/** Whole rupiah, rounded half-up; null when there is nothing to average. */
export const average = (total, count) =>
  count ? money(total).dividedBy(count).toDecimalPlaces(0, Decimal.ROUND_HALF_UP) : null;
