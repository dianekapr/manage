import { z } from "zod";
import { day, dayOrNull, id, listQuery, money, moneyOrZero, textOrNull } from "../../utils/schema.js";
import { CHANNELS } from "../settings/settings.validation.js";

export const STATUSES = ["PENDING", "CONFIRMED", "SHIPPED", "COMPLETED", "CANCELLED", "REFUNDED"];
export const PAYOUTS = ["PENDING", "PAID", "ON_HOLD"];

const fields = {
  channel: z.enum(CHANNELS, "Choose a channel"),
  buyerReference: textOrNull,
  orderDate: day,
  sellingPrice: money,
  discount: moneyOrZero,
  marketplaceFee: moneyOrZero,
  paymentFee: moneyOrZero,
  packagingCost: moneyOrZero,
  shippingSubsidy: moneyOrZero,
  otherSellingCost: moneyOrZero,
  notes: textOrNull,
};
const discountWithinPrice = [
  (o) => o.discount <= o.sellingPrice,
  { path: ["discount"], message: "Cannot be more than the selling price" },
];

export const createSchema = z.object({ inventoryItemId: id, ...fields }).refine(...discountWithinPrice);
export const updateSchema = z.object(fields).refine(...discountWithinPrice);
export const previewSchema = z
  .object({
    inventoryItemId: id,
    channel: fields.channel,
    sellingPrice: money,
    discount: moneyOrZero,
    marketplaceFee: moneyOrZero,
    paymentFee: moneyOrZero,
    packagingCost: moneyOrZero,
    shippingSubsidy: moneyOrZero,
    otherSellingCost: moneyOrZero,
  })
  .refine(...discountWithinPrice);

export const completeSchema = z.object({ completedDate: dayOrNull });
export const refundSchema = z.object({ refundDate: dayOrNull, refundLoss: moneyOrZero });
export const payoutSchema = z.object({ payoutStatus: z.enum(PAYOUTS), notes: textOrNull });
export const orderQuery = listQuery.extend({
  status: z.enum(STATUSES).optional(),
  channel: z.enum(CHANNELS).optional(),
  payoutStatus: z.enum(PAYOUTS).optional(),
});
