-- CreateEnum
CREATE TYPE "CardType" AS ENUM ('ALBUM', 'POB', 'LUCKY_DRAW', 'BROADCAST', 'MD', 'OTHER');

-- CreateEnum
CREATE TYPE "Recommendation" AS ENUM ('BUY', 'NEGOTIATE', 'SKIP', 'REVIEW');

-- CreateEnum
CREATE TYPE "PurchaseStatus" AS ENUM ('DRAFT', 'ORDERED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "CardCondition" AS ENUM ('MINT', 'LIKE_NEW', 'GOOD', 'FAIR', 'DAMAGED');

-- CreateEnum
CREATE TYPE "InventoryStatus" AS ENUM ('INCOMING', 'AVAILABLE', 'RESERVED', 'SOLD', 'DAMAGED', 'RETURNED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "SalesChannel" AS ENUM ('SHOPEE', 'X', 'INSTAGRAM', 'DIRECT', 'OTHER');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('PENDING', 'CONFIRMED', 'SHIPPED', 'COMPLETED', 'CANCELLED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "PayoutStatus" AS ENUM ('PENDING', 'PAID', 'ON_HOLD');

-- CreateEnum
CREATE TYPE "ExpenseCategory" AS ENUM ('PACKAGING', 'SHIPPING_SUPPLIES', 'MARKETING', 'OPERATIONAL', 'PLATFORM', 'OTHER');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "csrfToken" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Member" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Member_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Unit" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "Unit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MemberUnit" (
    "memberId" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,

    CONSTRAINT "MemberUnit_pkey" PRIMARY KEY ("memberId","unitId")
);

-- CreateTable
CREATE TABLE "Era" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "unitId" TEXT,
    "releaseDate" DATE,

    CONSTRAINT "Era_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CardVariant" (
    "id" TEXT NOT NULL,
    "memberId" TEXT,
    "unitId" TEXT,
    "eraId" TEXT NOT NULL,
    "cardType" "CardType" NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "referenceImagePath" TEXT,
    "dedupeKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CardVariant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SourcingCandidate" (
    "id" TEXT NOT NULL,
    "cardVariantId" TEXT NOT NULL,
    "sellerName" TEXT NOT NULL,
    "sellerReference" TEXT,
    "sellerPrice" DECIMAL(14,0) NOT NULL,
    "meanMarketPrice" DECIMAL(14,0),
    "medianMarketPrice" DECIMAL(14,0),
    "lowestListingPrice" DECIMAL(14,0),
    "comparableListingCount" INTEGER,
    "wishedByCount" INTEGER,
    "researchDate" DATE NOT NULL,
    "estimatedAcquisitionCost" DECIMAL(14,0) NOT NULL DEFAULT 0,
    "estimatedSellingPrice" DECIMAL(14,0),
    "estimatedSellingCosts" DECIMAL(14,0) NOT NULL DEFAULT 0,
    "estimatedHpp" DECIMAL(14,0) NOT NULL,
    "estimatedNetProfit" DECIMAL(14,0),
    "estimatedRoi" DECIMAL(12,2),
    "maxSellerPrice" DECIMAL(14,0),
    "minNetProfitUsed" DECIMAL(14,0) NOT NULL,
    "recommendation" "Recommendation" NOT NULL,
    "reasons" TEXT[],
    "overrideRecommendation" "Recommendation",
    "overrideReason" TEXT,
    "overriddenAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SourcingCandidate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MarketObservation" (
    "id" TEXT NOT NULL,
    "cardVariantId" TEXT NOT NULL,
    "observedOn" DATE NOT NULL,
    "sourceName" TEXT NOT NULL,
    "meanPrice" DECIMAL(14,0),
    "medianPrice" DECIMAL(14,0),
    "lowestPrice" DECIMAL(14,0),
    "comparableListingCount" INTEGER,
    "wishedByCount" INTEGER,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MarketObservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Purchase" (
    "id" TEXT NOT NULL,
    "purchaseNumber" TEXT NOT NULL,
    "sellerName" TEXT NOT NULL,
    "purchaseDate" DATE NOT NULL,
    "shippingCost" DECIMAL(14,0) NOT NULL DEFAULT 0,
    "paymentFee" DECIMAL(14,0) NOT NULL DEFAULT 0,
    "otherSharedCost" DECIMAL(14,0) NOT NULL DEFAULT 0,
    "status" "PurchaseStatus" NOT NULL DEFAULT 'DRAFT',
    "costsLockedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Purchase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PurchaseItem" (
    "id" TEXT NOT NULL,
    "purchaseId" TEXT NOT NULL,
    "lineNumber" INTEGER NOT NULL,
    "cardVariantId" TEXT NOT NULL,
    "sourcingCandidateId" TEXT,
    "purchasePrice" DECIMAL(14,0) NOT NULL,
    "directAcquisitionCost" DECIMAL(14,0) NOT NULL DEFAULT 0,
    "allocatedSharedCost" DECIMAL(14,0) NOT NULL DEFAULT 0,
    "finalHpp" DECIMAL(14,0) NOT NULL,
    "receivedDate" DATE,
    "cancelledAt" TIMESTAMP(3),
    "notes" TEXT,

    CONSTRAINT "PurchaseItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InventoryItem" (
    "id" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "cardVariantId" TEXT NOT NULL,
    "purchaseItemId" TEXT NOT NULL,
    "purchasePrice" DECIMAL(14,0) NOT NULL,
    "allocatedAcquisitionCost" DECIMAL(14,0) NOT NULL,
    "hpp" DECIMAL(14,0) NOT NULL,
    "condition" "CardCondition",
    "conditionNotes" TEXT,
    "frontImagePath" TEXT,
    "backImagePath" TEXT,
    "listingPrice" DECIMAL(14,0),
    "status" "InventoryStatus" NOT NULL DEFAULT 'INCOMING',
    "receivedDate" DATE NOT NULL,
    "listedAt" TIMESTAMP(3),
    "soldAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InventoryItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Order" (
    "id" TEXT NOT NULL,
    "orderNumber" TEXT NOT NULL,
    "inventoryItemId" TEXT NOT NULL,
    "channel" "SalesChannel" NOT NULL,
    "buyerReference" TEXT,
    "orderDate" DATE NOT NULL,
    "sellingPrice" DECIMAL(14,0) NOT NULL,
    "discount" DECIMAL(14,0) NOT NULL DEFAULT 0,
    "marketplaceFee" DECIMAL(14,0) NOT NULL DEFAULT 0,
    "paymentFee" DECIMAL(14,0) NOT NULL DEFAULT 0,
    "packagingCost" DECIMAL(14,0) NOT NULL DEFAULT 0,
    "shippingSubsidy" DECIMAL(14,0) NOT NULL DEFAULT 0,
    "otherSellingCost" DECIMAL(14,0) NOT NULL DEFAULT 0,
    "hppAtSale" DECIMAL(14,0),
    "revenue" DECIMAL(14,0),
    "netProfit" DECIMAL(14,0),
    "roi" DECIMAL(12,2),
    "status" "OrderStatus" NOT NULL DEFAULT 'PENDING',
    "payoutStatus" "PayoutStatus" NOT NULL DEFAULT 'PENDING',
    "completedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "refundedAt" TIMESTAMP(3),
    "refundLoss" DECIMAL(14,0),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Expense" (
    "id" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "amount" DECIMAL(14,0) NOT NULL,
    "category" "ExpenseCategory" NOT NULL,
    "expenseDate" DATE NOT NULL,
    "coveredByOrderCosts" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "voidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Expense_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BusinessSetting" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BusinessSetting_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "NumberSequence" (
    "key" TEXT NOT NULL,
    "value" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "NumberSequence_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "Session"("tokenHash");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "Member_name_key" ON "Member"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Unit_name_key" ON "Unit"("name");

-- CreateIndex
CREATE INDEX "MemberUnit_unitId_idx" ON "MemberUnit"("unitId");

-- CreateIndex
CREATE UNIQUE INDEX "Era_name_unitId_key" ON "Era"("name", "unitId");

-- CreateIndex
CREATE UNIQUE INDEX "CardVariant_dedupeKey_key" ON "CardVariant"("dedupeKey");

-- CreateIndex
CREATE INDEX "CardVariant_memberId_idx" ON "CardVariant"("memberId");

-- CreateIndex
CREATE INDEX "CardVariant_unitId_idx" ON "CardVariant"("unitId");

-- CreateIndex
CREATE INDEX "CardVariant_eraId_idx" ON "CardVariant"("eraId");

-- CreateIndex
CREATE INDEX "SourcingCandidate_cardVariantId_idx" ON "SourcingCandidate"("cardVariantId");

-- CreateIndex
CREATE INDEX "SourcingCandidate_researchDate_idx" ON "SourcingCandidate"("researchDate");

-- CreateIndex
CREATE INDEX "SourcingCandidate_recommendation_idx" ON "SourcingCandidate"("recommendation");

-- CreateIndex
CREATE INDEX "MarketObservation_cardVariantId_observedOn_idx" ON "MarketObservation"("cardVariantId", "observedOn");

-- CreateIndex
CREATE UNIQUE INDEX "Purchase_purchaseNumber_key" ON "Purchase"("purchaseNumber");

-- CreateIndex
CREATE INDEX "Purchase_purchaseDate_idx" ON "Purchase"("purchaseDate");

-- CreateIndex
CREATE INDEX "Purchase_status_idx" ON "Purchase"("status");

-- CreateIndex
CREATE INDEX "PurchaseItem_cardVariantId_idx" ON "PurchaseItem"("cardVariantId");

-- CreateIndex
CREATE INDEX "PurchaseItem_sourcingCandidateId_idx" ON "PurchaseItem"("sourcingCandidateId");

-- CreateIndex
CREATE UNIQUE INDEX "PurchaseItem_purchaseId_lineNumber_key" ON "PurchaseItem"("purchaseId", "lineNumber");

-- CreateIndex
CREATE UNIQUE INDEX "InventoryItem_sku_key" ON "InventoryItem"("sku");

-- CreateIndex
CREATE UNIQUE INDEX "InventoryItem_purchaseItemId_key" ON "InventoryItem"("purchaseItemId");

-- CreateIndex
CREATE INDEX "InventoryItem_cardVariantId_idx" ON "InventoryItem"("cardVariantId");

-- CreateIndex
CREATE INDEX "InventoryItem_status_idx" ON "InventoryItem"("status");

-- CreateIndex
CREATE INDEX "InventoryItem_receivedDate_idx" ON "InventoryItem"("receivedDate");

-- CreateIndex
CREATE UNIQUE INDEX "Order_orderNumber_key" ON "Order"("orderNumber");

-- CreateIndex
CREATE INDEX "Order_inventoryItemId_idx" ON "Order"("inventoryItemId");

-- CreateIndex
CREATE INDEX "Order_status_idx" ON "Order"("status");

-- CreateIndex
CREATE INDEX "Order_completedAt_idx" ON "Order"("completedAt");

-- CreateIndex
CREATE INDEX "Expense_expenseDate_idx" ON "Expense"("expenseDate");

-- CreateIndex
CREATE INDEX "AuditLog_entityType_entityId_idx" ON "AuditLog"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberUnit" ADD CONSTRAINT "MemberUnit_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberUnit" ADD CONSTRAINT "MemberUnit_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Era" ADD CONSTRAINT "Era_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CardVariant" ADD CONSTRAINT "CardVariant_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CardVariant" ADD CONSTRAINT "CardVariant_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CardVariant" ADD CONSTRAINT "CardVariant_eraId_fkey" FOREIGN KEY ("eraId") REFERENCES "Era"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SourcingCandidate" ADD CONSTRAINT "SourcingCandidate_cardVariantId_fkey" FOREIGN KEY ("cardVariantId") REFERENCES "CardVariant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketObservation" ADD CONSTRAINT "MarketObservation_cardVariantId_fkey" FOREIGN KEY ("cardVariantId") REFERENCES "CardVariant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseItem" ADD CONSTRAINT "PurchaseItem_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "Purchase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseItem" ADD CONSTRAINT "PurchaseItem_cardVariantId_fkey" FOREIGN KEY ("cardVariantId") REFERENCES "CardVariant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseItem" ADD CONSTRAINT "PurchaseItem_sourcingCandidateId_fkey" FOREIGN KEY ("sourcingCandidateId") REFERENCES "SourcingCandidate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryItem" ADD CONSTRAINT "InventoryItem_cardVariantId_fkey" FOREIGN KEY ("cardVariantId") REFERENCES "CardVariant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryItem" ADD CONSTRAINT "InventoryItem_purchaseItemId_fkey" FOREIGN KEY ("purchaseItemId") REFERENCES "PurchaseItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_inventoryItemId_fkey" FOREIGN KEY ("inventoryItemId") REFERENCES "InventoryItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Constraints Prisma cannot express (see docs/DATABASE.md).
CREATE UNIQUE INDEX "Order_one_active_per_item" ON "Order" ("inventoryItemId") WHERE "status" NOT IN ('CANCELLED','REFUNDED');
CREATE UNIQUE INDEX "Era_name_without_unit" ON "Era" ("name") WHERE "unitId" IS NULL;
ALTER TABLE "Order" ADD CONSTRAINT "Order_discount_range" CHECK ("discount" <= "sellingPrice");
ALTER TABLE "SourcingCandidate" ADD CONSTRAINT "SourcingCandidate_sellerPrice_nonneg" CHECK ("sellerPrice" >= 0);
ALTER TABLE "SourcingCandidate" ADD CONSTRAINT "SourcingCandidate_meanMarketPrice_nonneg" CHECK ("meanMarketPrice" >= 0);
ALTER TABLE "SourcingCandidate" ADD CONSTRAINT "SourcingCandidate_medianMarketPrice_nonneg" CHECK ("medianMarketPrice" >= 0);
ALTER TABLE "SourcingCandidate" ADD CONSTRAINT "SourcingCandidate_lowestListingPrice_nonneg" CHECK ("lowestListingPrice" >= 0);
ALTER TABLE "SourcingCandidate" ADD CONSTRAINT "SourcingCandidate_comparableListingCount_nonneg" CHECK ("comparableListingCount" >= 0);
ALTER TABLE "SourcingCandidate" ADD CONSTRAINT "SourcingCandidate_wishedByCount_nonneg" CHECK ("wishedByCount" >= 0);
ALTER TABLE "SourcingCandidate" ADD CONSTRAINT "SourcingCandidate_estimatedAcquisitionCost_nonneg" CHECK ("estimatedAcquisitionCost" >= 0);
ALTER TABLE "SourcingCandidate" ADD CONSTRAINT "SourcingCandidate_estimatedSellingPrice_nonneg" CHECK ("estimatedSellingPrice" >= 0);
ALTER TABLE "SourcingCandidate" ADD CONSTRAINT "SourcingCandidate_estimatedSellingCosts_nonneg" CHECK ("estimatedSellingCosts" >= 0);
ALTER TABLE "SourcingCandidate" ADD CONSTRAINT "SourcingCandidate_estimatedHpp_nonneg" CHECK ("estimatedHpp" >= 0);
ALTER TABLE "SourcingCandidate" ADD CONSTRAINT "SourcingCandidate_minNetProfitUsed_nonneg" CHECK ("minNetProfitUsed" >= 0);
ALTER TABLE "MarketObservation" ADD CONSTRAINT "MarketObservation_meanPrice_nonneg" CHECK ("meanPrice" >= 0);
ALTER TABLE "MarketObservation" ADD CONSTRAINT "MarketObservation_medianPrice_nonneg" CHECK ("medianPrice" >= 0);
ALTER TABLE "MarketObservation" ADD CONSTRAINT "MarketObservation_lowestPrice_nonneg" CHECK ("lowestPrice" >= 0);
ALTER TABLE "MarketObservation" ADD CONSTRAINT "MarketObservation_comparableListingCount_nonneg" CHECK ("comparableListingCount" >= 0);
ALTER TABLE "MarketObservation" ADD CONSTRAINT "MarketObservation_wishedByCount_nonneg" CHECK ("wishedByCount" >= 0);
ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_shippingCost_nonneg" CHECK ("shippingCost" >= 0);
ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_paymentFee_nonneg" CHECK ("paymentFee" >= 0);
ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_otherSharedCost_nonneg" CHECK ("otherSharedCost" >= 0);
ALTER TABLE "PurchaseItem" ADD CONSTRAINT "PurchaseItem_purchasePrice_nonneg" CHECK ("purchasePrice" >= 0);
ALTER TABLE "PurchaseItem" ADD CONSTRAINT "PurchaseItem_directAcquisitionCost_nonneg" CHECK ("directAcquisitionCost" >= 0);
ALTER TABLE "PurchaseItem" ADD CONSTRAINT "PurchaseItem_allocatedSharedCost_nonneg" CHECK ("allocatedSharedCost" >= 0);
ALTER TABLE "PurchaseItem" ADD CONSTRAINT "PurchaseItem_finalHpp_nonneg" CHECK ("finalHpp" >= 0);
ALTER TABLE "InventoryItem" ADD CONSTRAINT "InventoryItem_purchasePrice_nonneg" CHECK ("purchasePrice" >= 0);
ALTER TABLE "InventoryItem" ADD CONSTRAINT "InventoryItem_allocatedAcquisitionCost_nonneg" CHECK ("allocatedAcquisitionCost" >= 0);
ALTER TABLE "InventoryItem" ADD CONSTRAINT "InventoryItem_hpp_nonneg" CHECK ("hpp" >= 0);
ALTER TABLE "InventoryItem" ADD CONSTRAINT "InventoryItem_listingPrice_nonneg" CHECK ("listingPrice" >= 0);
ALTER TABLE "Order" ADD CONSTRAINT "Order_sellingPrice_nonneg" CHECK ("sellingPrice" >= 0);
ALTER TABLE "Order" ADD CONSTRAINT "Order_discount_nonneg" CHECK ("discount" >= 0);
ALTER TABLE "Order" ADD CONSTRAINT "Order_marketplaceFee_nonneg" CHECK ("marketplaceFee" >= 0);
ALTER TABLE "Order" ADD CONSTRAINT "Order_paymentFee_nonneg" CHECK ("paymentFee" >= 0);
ALTER TABLE "Order" ADD CONSTRAINT "Order_packagingCost_nonneg" CHECK ("packagingCost" >= 0);
ALTER TABLE "Order" ADD CONSTRAINT "Order_shippingSubsidy_nonneg" CHECK ("shippingSubsidy" >= 0);
ALTER TABLE "Order" ADD CONSTRAINT "Order_otherSellingCost_nonneg" CHECK ("otherSellingCost" >= 0);
ALTER TABLE "Order" ADD CONSTRAINT "Order_hppAtSale_nonneg" CHECK ("hppAtSale" >= 0);
ALTER TABLE "Order" ADD CONSTRAINT "Order_revenue_nonneg" CHECK ("revenue" >= 0);
ALTER TABLE "Order" ADD CONSTRAINT "Order_refundLoss_nonneg" CHECK ("refundLoss" >= 0);
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_amount_nonneg" CHECK ("amount" >= 0);
