-- AlterTable
ALTER TABLE "PriceLine" ADD COLUMN     "internalNote" TEXT,
ADD COLUMN     "shipAliquots" INTEGER,
ADD COLUMN     "shipPerAliquot" DECIMAL(12,2),
ADD COLUMN     "siteCost" DECIMAL(12,2),
ADD COLUMN     "timepointRef" TEXT;
