-- CreateEnum
CREATE TYPE "CollectionType" AS ENUM ('PROSPECTIVE', 'RETROSPECTIVE');

-- AlterTable
ALTER TABLE "Quote" ADD COLUMN     "hubspotCompanyId" TEXT,
ADD COLUMN     "hubspotContactId" TEXT;

-- CreateTable
CREATE TABLE "PriceLine" (
    "id" TEXT NOT NULL,
    "quoteId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "rate" DECIMAL(12,2) NOT NULL,
    "unit" TEXT NOT NULL,
    "quantity" INTEGER,
    "appliesToKind" TEXT,
    "appliesToRef" TEXT,
    "indication" TEXT,
    "stage" TEXT,
    "specimens" JSONB,
    "collectionType" "CollectionType",
    "timepoints" INTEGER,
    "clinicalData" TEXT,
    "bundleKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PriceLine_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PriceLine_quoteId_position_idx" ON "PriceLine"("quoteId", "position");

-- CreateIndex
CREATE INDEX "PriceLine_bundleKey_idx" ON "PriceLine"("bundleKey");

-- CreateIndex
CREATE INDEX "Quote_hubspotCompanyId_idx" ON "Quote"("hubspotCompanyId");

-- CreateIndex
CREATE INDEX "Quote_hubspotContactId_hubspotCompanyId_idx" ON "Quote"("hubspotContactId", "hubspotCompanyId");

-- AddForeignKey
ALTER TABLE "PriceLine" ADD CONSTRAINT "PriceLine_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "Quote"("id") ON DELETE CASCADE ON UPDATE CASCADE;
