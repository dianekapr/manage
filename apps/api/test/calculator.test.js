import { describe, expect, it } from "vitest";
import {
  allocateSharedCost,
  evaluateSourcing,
  finalHpp,
  roi,
} from "../src/services/finance-calculator.js";

const str = (values) => values.map(String);
const total = (values) => values.reduce((a, b) => a + Number(b), 0);

describe("HPP and shared cost allocation", () => {
  it("adds purchase price, direct cost and allocated share", () => {
    expect(String(finalHpp(50000, 2000, 3333))).toBe("55333");
  });

  it("allocates in proportion to purchase price", () => {
    expect(str(allocateSharedCost(15000, [100000, 50000]))).toEqual(["10000", "5000"]);
  });

  it("gives the rounding remainder to the earlier line on a tie", () => {
    expect(str(allocateSharedCost(10000, [1, 1, 1]))).toEqual(["3334", "3333", "3333"]);
  });

  it("gives the remainder to the largest fraction first", () => {
    expect(str(allocateSharedCost(10, [1, 2]))).toEqual(["3", "7"]);
  });

  it("always sums to the shared cost", () => {
    for (const [cost, prices] of [
      [1, [3, 3, 3]],
      [9999, [12345, 67890, 11111, 7]],
      [20000, [45000, 45000, 30000, 85000, 1, 2]],
      [0, [10, 20]],
    ]) {
      expect(total(allocateSharedCost(cost, prices))).toBe(cost);
    }
  });

  it("splits equally when every price is zero", () => {
    expect(str(allocateSharedCost(5, [0, 0]))).toEqual(["3", "2"]);
  });

  it("returns no ROI when HPP is zero", () => {
    expect(roi(100, 0)).toBeNull();
    expect(String(roi(14000, 36000))).toBe("38.89");
  });
});

describe("sourcing evaluation", () => {
  const settings = {
    minNetProfit: 14000,
    wishlistThreshold: 50,
    minComparableListings: 3,
    maxResearchAgeDays: 30,
    maxMeanMedianGapPct: 25,
    maxNegotiationDiscountPct: 30,
  };
  const today = new Date("2026-12-30");
  const base = {
    sellerPrice: 30000,
    estimatedAcquisitionCost: 5000,
    estimatedSellingPrice: 55000,
    estimatedSellingCosts: 6000,
    meanMarketPrice: 55000,
    medianMarketPrice: 54000,
    comparableListingCount: 5,
    wishedByCount: 51,
    researchDate: today,
  };
  const evaluate = (changes = {}) => evaluateSourcing({ ...base, ...changes }, settings, today);

  it("calculates HPP, net profit, ROI and the highest workable price", () => {
    const result = evaluate();
    expect(String(result.estimatedHpp)).toBe("35000");
    expect(String(result.estimatedNetProfit)).toBe("14000");
    expect(String(result.estimatedRoi)).toBe("40");
    expect(String(result.maxSellerPrice)).toBe("30000");
  });

  it("says BUY at exactly the minimum", () => {
    expect(evaluate().recommendation).toBe("BUY");
  });

  it("says NEGOTIATE up to a 30% discount and SKIP beyond it", () => {
    expect(evaluate({ sellerPrice: 30001 }).recommendation).toBe("NEGOTIATE");
    // Max workable price stays 30000; 30000 / 42857 is just above 70%.
    expect(evaluate({ sellerPrice: 42857 }).recommendation).toBe("NEGOTIATE");
    expect(evaluate({ sellerPrice: 42858 }).recommendation).toBe("SKIP");
  });

  it.each([
    ["mean missing", { meanMarketPrice: null }],
    ["selling price missing", { estimatedSellingPrice: null }],
    ["too few listings", { comparableListingCount: 2 }],
    ["listing count unknown", { comparableListingCount: null }],
    ["stale research", { researchDate: new Date("2026-11-29") }],
    ["median far from mean", { medianMarketPrice: 40000 }],
  ])("says REVIEW when %s", (_, changes) => {
    expect(evaluate(changes).recommendation).toBe("REVIEW");
  });

  it("treats the wishlist only as a signal", () => {
    expect(evaluate({ wishedByCount: 50 })).toMatchObject({
      meetsDemand: false,
      recommendation: "BUY",
    });
    expect(evaluate().meetsDemand).toBe(true);
  });

  it("warns when the selling price is above the mean", () => {
    expect(evaluate({ estimatedSellingPrice: 60000 }).warnings).toHaveLength(1);
  });
});
