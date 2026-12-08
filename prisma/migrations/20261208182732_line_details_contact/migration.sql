-- AlterTable
ALTER TABLE "PriceLine" ADD COLUMN     "indicationOverride" TEXT;

-- AlterTable
ALTER TABLE "Quote" ADD COLUMN     "sponsorContactEmail" TEXT;

-- CreateIndex
CREATE INDEX "Quote_client_sponsorContactEmail_idx" ON "Quote"("client", "sponsorContactEmail");
