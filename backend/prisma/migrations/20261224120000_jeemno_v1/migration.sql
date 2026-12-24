-- CreateEnum
CREATE TYPE "Diet" AS ENUM ('VEG', 'EGG', 'NON_VEG', 'VEGAN');

-- CreateEnum
CREATE TYPE "ServiceRequestType" AS ENUM ('ASSISTANCE', 'BILL');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "SessionPaymentMethod" ADD VALUE 'UPI';
ALTER TYPE "SessionPaymentMethod" ADD VALUE 'CARD';

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "tokenVersion" INTEGER NOT NULL DEFAULT 0,
ALTER COLUMN "country" DROP NOT NULL;

-- AlterTable
ALTER TABLE "restaurants" ADD COLUMN     "address" TEXT,
ADD COLUMN     "nextBillNumber" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "phone" TEXT,
ADD COLUMN     "taxId" TEXT,
ADD COLUMN     "upiId" TEXT,
ALTER COLUMN "country" DROP NOT NULL;

-- AlterTable
ALTER TABLE "menu_items" ADD COLUMN     "diet" "Diet",
ADD COLUMN     "imageId" TEXT,
ADD COLUMN     "isFeatured" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "restaurant_tables" ADD COLUMN     "qrVersion" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "table_sessions" ADD COLUMN     "billNumber" INTEGER;

-- AlterTable
ALTER TABLE "dining_orders" ADD COLUMN     "placedByUserId" TEXT,
ADD COLUMN     "readyAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "dining_order_items" ADD COLUMN     "note" TEXT;

-- AlterTable
ALTER TABLE "session_payments" ADD COLUMN     "reference" TEXT;

-- CreateTable
CREATE TABLE "menu_images" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "menu_images_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_invites" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" "StaffRole" NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_invites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "service_requests" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "tableId" TEXT NOT NULL,
    "type" "ServiceRequestType" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),
    "resolvedByUserId" TEXT,

    CONSTRAINT "service_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "menu_images_restaurantId_idx" ON "menu_images"("restaurantId");

-- CreateIndex
CREATE UNIQUE INDEX "staff_invites_tokenHash_key" ON "staff_invites"("tokenHash");

-- CreateIndex
CREATE INDEX "staff_invites_restaurantId_acceptedAt_idx" ON "staff_invites"("restaurantId", "acceptedAt");

-- CreateIndex
CREATE INDEX "service_requests_restaurantId_resolvedAt_idx" ON "service_requests"("restaurantId", "resolvedAt");

-- CreateIndex
CREATE INDEX "service_requests_tableId_resolvedAt_idx" ON "service_requests"("tableId", "resolvedAt");

-- CreateIndex
CREATE UNIQUE INDEX "menu_items_imageId_key" ON "menu_items"("imageId");

-- CreateIndex
CREATE INDEX "menu_items_restaurantId_isActive_idx" ON "menu_items"("restaurantId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "table_sessions_restaurantId_billNumber_key" ON "table_sessions"("restaurantId", "billNumber");

-- AddForeignKey
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_imageId_fkey" FOREIGN KEY ("imageId") REFERENCES "menu_images"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_images" ADD CONSTRAINT "menu_images_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_invites" ADD CONSTRAINT "staff_invites_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "restaurant_tables"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_resolvedByUserId_fkey" FOREIGN KEY ("resolvedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dining_orders" ADD CONSTRAINT "dining_orders_placedByUserId_fkey" FOREIGN KEY ("placedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

