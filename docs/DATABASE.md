# Database

The draft model is [prisma/schema.prisma](../prisma/schema.prisma). The specification refers to a supplied Prisma schema, but none was included, so this one was derived from the requirements. If you have the original, it should be compared before the first migration.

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
- **Snapshots:** inventory keeps its cost fields; orders store `hppAtSale`, `revenue`, `netProfit`, `roi` and each fee.
- **Card duplicates** are blocked by a normalised `dedupeKey`, because a unique index over nullable member/unit columns would not catch them.
- **Seller** is a text field; there is no Seller entity.
- **NumberSequence** is one entity beyond the specified list, used for SKU and document numbers.
- **Timestamps** are stored in UTC; business dates are `DATE`.

## Raw SQL for the first migration

Prisma's schema language does not express these (partial indexes are only a preview feature in Prisma 7):

```sql
CREATE UNIQUE INDEX "Order_one_active_per_item"
  ON "Order" ("inventoryItemId")
  WHERE "status" NOT IN ('CANCELLED','REFUNDED');

ALTER TABLE "Order" ADD CONSTRAINT "Order_discount_range"
  CHECK ("discount" >= 0 AND "discount" <= "sellingPrice");

-- Also: CHECK (>= 0) on every cost, price and fee column.
-- Also: unique Era name where unitId IS NULL (NULLs are distinct by default).
```

## Verification so far

Run on 2026-12-29 with Prisma 7.10.1 and a temporary PostgreSQL 16, outside this repository:

- `prisma validate` and `prisma generate` succeeded; the generated client is JavaScript.
- The schema migrated cleanly.
- With the partial index, a second active order for one item was rejected, while a cancelled order stayed alongside an active one.
- `prisma migrate diff` afterwards was empty, so Prisma does not try to drop the index.

The CHECK constraints for non-negative values and the Era index are not yet written or tested.
