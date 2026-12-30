# Database

The draft model is [prisma/schema.prisma](../prisma/schema.prisma). The specification refers to a supplied Prisma schema, but none was included, so this one was derived from the requirements. If you have the original, compare it now: the first migration exists but holds no real data, so it can still be replaced.

## Relationships

```
Unit >─< Member   (MemberUnit)
Era ─< CardVariant >─ Member?, Unit?
CardVariant ─< SourcingCandidate, MarketObservation, PurchaseItem, InventoryItem
Purchase ─< PurchaseItem ─| InventoryItem ─< Order
SourcingCandidate ─< PurchaseItem
User ─< Session, AuditLog
Expense, BusinessSetting, NumberSequence   (standalone)
```

## Decisions

- **Money** is `Decimal(14,0)`; ROI is `Decimal(12,2)`.
- **Deletes** of business records are restricted by foreign keys. Cancel or void instead. Cascades exist only for sessions and member–unit links.
- **Write-offs:** `InventoryItem.writtenOffAt` dates the loss (second migration).
- **Snapshots:** inventory keeps its cost fields; orders store `hppAtSale`, `revenue`, `netProfit`, `roi` and each fee.
- **Card duplicates** are blocked by a normalised `dedupeKey`, because a unique index over nullable member/unit columns would not catch them.
- **Seller** is a text field; there is no Seller entity.
- **NumberSequence** is one entity beyond the specified list, used for SKU and document numbers.
- **Timestamps** are stored in UTC; business dates are `DATE`.

## Constraints added as raw SQL

Prisma's schema language does not express these, so they are appended to the `init` migration:

- at most one order per item that is not CANCELLED or REFUNDED (partial unique index);
- unique Era name where there is no unit;
- discount not above selling price;
- no negative costs, prices, fees or counts.

## Verification

Run on 2026-12-29 against PostgreSQL 16:

- The migration applies to an empty database, and `prisma migrate diff` afterwards is empty.
- Tests cover the one-active-order index, the discount check and one negative-amount check. The Era index and the other non-negative checks have no dedicated test.
