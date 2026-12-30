-- AlterTable
ALTER TABLE "InventoryItem" ADD COLUMN     "writtenOffAt" DATE;

-- Cards written off before this column existed: use the day of the last change (Jakarta).
UPDATE "InventoryItem" SET "writtenOffAt" = (("updatedAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Jakarta')::date WHERE "status" = 'CANCELLED';
