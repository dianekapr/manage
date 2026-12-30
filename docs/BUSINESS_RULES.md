# Business Rules

Rules marked **[A]** are assumptions that fill a gap in the specification. Those marked **[A, confirmed]** materially affect money or behaviour; the owner approved them on 2026-12-30.

## Money and dates

- IDR, stored as whole rupiah in `Decimal(14,0)`. **[A]** Fractional input is rejected.
- All arithmetic uses Prisma Decimal in one service, `finance-calculator`. Never JavaScript floats. The API sends money as strings.
- The web app does not reimplement formulas; live previews call the API.
- ROI is a percentage with 2 decimals, rounded half-up. It is empty when HPP is 0.
- **[A]** Business dates and period boundaries use `Asia/Jakarta`.

## Sourcing

```
estimatedHpp       = sellerPrice + estimatedAcquisitionCost
estimatedNetProfit = estimatedSellingPrice - estimatedHpp - estimatedSellingCosts
estimatedRoi       = estimatedNetProfit / estimatedHpp * 100
maxSellerPrice     = estimatedSellingPrice - estimatedSellingCosts
                     - estimatedAcquisitionCost - minimumNetProfit
```

**Benchmark [A, confirmed]:** the mean market price is the benchmark. The estimated selling price is pre-filled from the mean and stays editable. Entering a price above the mean shows a warning. Median is shown for comparison only.

**Recommendation**, first match wins:

1. `REVIEW` — **[A, confirmed]** any of: mean missing; estimated selling price missing; fewer than 3 comparable listings; research date older than 30 days; median differs from mean by more than 25%.
2. `BUY` — estimatedNetProfit ≥ minimum (default Rp14,000; exactly Rp14,000 is BUY).
3. `NEGOTIATE` — **[A, confirmed]** maxSellerPrice ≥ 70% of the asking price (a discount of up to 30% would make it work).
4. `SKIP` — otherwise.

All numbers in rules 1 and 3 are editable settings.

**Wishlist:** "wished by" above 50 (51 or more) is labelled as meeting the demand screen. At or below 50 is labelled low demand. It never changes the recommendation.

**Stored result [A]:** the recommendation is what was true when the candidate was saved. It does not turn into REVIEW later as the research ages. Editing and saving re-evaluates with current settings and clears any override. A candidate on a purchase cannot be edited.

**Override:** any recommendation can be overridden with a required reason. The computed one is kept.

**History:** each candidate stores the threshold used at evaluation. Changing the setting does not rewrite old candidates. Rejected candidates are not deleted.

## Purchases and HPP

```
totalSharedCost     = shippingCost + paymentFee + otherSharedCost
allocatedSharedCost = totalSharedCost * itemPurchasePrice / totalPurchasePrice
finalHpp            = purchasePrice + directAcquisitionCost + allocatedSharedCost
```

- **[A]** Rounding uses largest remainder: floor each share, then give the leftover rupiah one at a time to the largest fractional parts, ties to the lowest line number. The shares always sum to the shared cost.
- **[A]** If every purchase price is 0, the shared cost is split equally by the same method.
- **[A, confirmed]** Allocation is recalculated while the purchase is DRAFT or ORDERED, and locked at the first receipt. After that, prices and shared costs cannot be edited.
- **[A, confirmed]** If an item never arrives: cancelled before any receipt, costs are reallocated over the remaining items. Cancelled after the lock, received items keep their HPP, and any money not refunded for the missing item is recorded as an expense.

Status:

- `DRAFT → ORDERED → PARTIALLY_RECEIVED → RECEIVED`; the last two follow from receipts.
- **[A]** A purchase can go straight from ORDERED to RECEIVED when all items arrive together.
- **[A]** `CANCELLED` is allowed only from DRAFT or ORDERED (nothing received).

Receiving an item creates its inventory item in the same transaction. A unique constraint on the purchase item makes a repeated receive harmless.

## Inventory

| Status | Meaning |
|---|---|
| INCOMING | Received, awaiting inspection |
| AVAILABLE | Inspected, can be ordered |
| RESERVED | Held by an active order |
| SOLD | Order completed |
| DAMAGED | Not sellable as is |
| RETURNED | Came back after a refund, awaiting inspection |
| CANCELLED | Removed from stock |

- **[A]** Inspection requires a condition; images are recommended, not required.
- **[A]** "Listed" is not a status: it is a listing price plus `listedAt` on an AVAILABLE item.
- Only AVAILABLE items can be ordered. RESERVED and SOLD are set by the order workflow, not by hand.
- Purchase price and HPP are never edited after creation.
- **[A]** SKU format `PC-000001`, never reused.

**Write-off [A]:** moving a card to CANCELLED removes it from stock and inventory value, and its HPP is deducted from business profit on the write-off date.

## Orders

One order, one card. A database index allows at most one order per item that is not CANCELLED or REFUNDED.

| Order change | Inventory effect |
|---|---|
| Created (PENDING) | AVAILABLE → RESERVED |
| CONFIRMED, SHIPPED | stays RESERVED |
| COMPLETED | → SOLD, `soldAt` set, snapshots written |
| CANCELLED (before COMPLETED) | → AVAILABLE |
| REFUNDED (after COMPLETED) | → RETURNED, then inspected back to AVAILABLE or DAMAGED |

**[A]** COMPLETED is allowed from CONFIRMED or SHIPPED (hand-to-hand sales skip shipping).

```
revenue   = sellingPrice - discount
netProfit = revenue - hppAtSale - marketplaceFee - paymentFee
            - packagingCost - shippingSubsidy - otherSellingCosts
roi       = netProfit / hppAtSale * 100
```

- **[A]** Shipping paid by the buyer is pass-through and not part of revenue.
- Snapshots are written at completion. A completed order's money fields are read-only; only payout status and notes can change.
- Fee presets only pre-fill new orders.
- **[A]** A preset has a marketplace fee percentage (of revenue, rounded half-up to whole rupiah), a payment fee and a packaging cost, per channel.
- **[A]** Completion and refund dates are business dates chosen by the owner: not in the future, completion not before the order date, refund not before completion.
- **[A]** Cancelling an order records no cost. Money already spent on it (for example shipping) is entered as an expense.

**Refunds [A, confirmed]:** full refunds only. A refunded order leaves realized revenue and profit. The fees and costs you did not get back are entered as `refundLoss` and deducted in the month of the refund. This means the original month's totals change after a refund.

## Expenses and double counting

- Operating expenses are separate from acquisition costs and order selling costs.
- **[A, confirmed]** Bulk packaging or supply purchases can be marked "covered by per-order costs". They count as cash spent but are not deducted from profit again. The flag defaults on for PACKAGING and SHIPPING_SUPPLIES.
- **[A]** Expenses are voided, not deleted.

```
businessProfit = sum(netProfit of COMPLETED orders)
                 - sum(expenses not covered, not voided) - sum(refundLoss)
                 - sum(HPP of written-off cards)
```

## Metrics

| Metric | Formula | Scope |
|---|---|---|
| Inventory quantity | count of items not SOLD or CANCELLED | now |
| Incoming | unreceived items on ORDERED/PARTIALLY_RECEIVED purchases, and INCOMING items, shown separately | now |
| Inventory value | sum of HPP of items not SOLD or CANCELLED (includes DAMAGED) | now |
| Purchase spending | purchase prices + direct + shared costs, excluding cancelled items and DRAFT purchases | by purchase date |
| Gross revenue | sum of revenue | COMPLETED, by completion date |
| Realized net profit | sum of netProfit | COMPLETED, by completion date |
| Pending orders | count of PENDING, CONFIRMED, SHIPPED | now |
| Profit by member / era | sum of netProfit grouped by card; cards with no member show as "Unit / Group" | COMPLETED in period |
| Average selling price | revenue / order count | COMPLETED in period |
| ROI per item | netProfit / hppAtSale | per completed order |
| Inventory aging | today − received date, buckets 0–30, 31–60, 61–90, 90+ days | unsold stock |
| Sell-through rate | sold in period / (stock at period start + received in period) | period |
| Sourcing conversion | candidates linked to a non-cancelled purchase item / candidates | by research date |
| Stock by member | count of unsold items | now |

Market prices are manual observations of **asking prices** unless the source says otherwise, and are labelled that way. No observation is generated or seeded.
