CREATE TYPE "StaffRole" AS ENUM ('OWNER_ADMIN', 'KITCHEN', 'WAITER', 'CASHIER');
CREATE TYPE "TaxPricingMode" AS ENUM ('INCLUSIVE', 'EXCLUSIVE');
CREATE TYPE "TableSessionStatus" AS ENUM ('OPEN', 'CLOSED');
CREATE TYPE "DiningOrderStatus" AS ENUM (
    'PENDING_APPROVAL',
    'ACCEPTED',
    'PREPARING',
    'READY',
    'SERVED',
    'REJECTED',
    'CANCELLED'
);
CREATE TYPE "SessionPaymentMethod" AS ENUM ('CASH');

ALTER TABLE "restaurants"
    ADD COLUMN "currencyCode" TEXT NOT NULL DEFAULT 'INR',
    ADD COLUMN "timezone" TEXT NOT NULL DEFAULT 'UTC',
    ADD COLUMN "taxPricingMode" "TaxPricingMode" NOT NULL DEFAULT 'EXCLUSIVE',
    ADD COLUMN "autoAcceptOrders" BOOLEAN NOT NULL DEFAULT false;

UPDATE "restaurants"
SET "currencyCode" = CASE
    WHEN "country"::TEXT = 'America' THEN 'USD'
    ELSE 'INR'
END;

ALTER TABLE "menu_items"
    ADD COLUMN "categoryId" TEXT,
    ADD COLUMN "description" TEXT,
    ADD COLUMN "priceMinor" INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN "taxRateBps" INTEGER,
    ADD COLUMN "isAvailable" BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;

UPDATE "menu_items"
SET "priceMinor" = ROUND("price" * 100)::INTEGER;

CREATE TABLE "restaurant_staff" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "StaffRole" NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "restaurant_staff_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "menu_categories" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "taxRateBps" INTEGER NOT NULL DEFAULT 0,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "menu_categories_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "restaurant_tables" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "qrTokenHash" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "restaurant_tables_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "table_sessions" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "tableId" TEXT NOT NULL,
    "status" "TableSessionStatus" NOT NULL DEFAULT 'OPEN',
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3),
    "subtotalMinor" INTEGER,
    "taxMinor" INTEGER,
    "totalMinor" INTEGER,
    "taxPricingModeSnapshot" "TaxPricingMode",
    "currencyCodeSnapshot" TEXT,
    "closedByUserId" TEXT,
    CONSTRAINT "table_sessions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "dining_orders" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "roundNumber" INTEGER NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "requestHash" TEXT NOT NULL,
    "status" "DiningOrderStatus" NOT NULL DEFAULT 'PENDING_APPROVAL',
    "autoAccepted" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "rejectionReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "approvedAt" TIMESTAMP(3),
    "approvedByUserId" TEXT,
    CONSTRAINT "dining_orders_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "dining_order_items" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "menuItemId" TEXT,
    "itemNameSnapshot" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPriceMinorSnapshot" INTEGER NOT NULL,
    "taxRateBpsSnapshot" INTEGER NOT NULL,
    "lineSubtotalMinor" INTEGER NOT NULL,
    "taxAmountMinor" INTEGER,
    CONSTRAINT "dining_order_items_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "session_payments" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "method" "SessionPaymentMethod" NOT NULL DEFAULT 'CASH',
    "recordedByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "session_payments_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "restaurant_staff_restaurantId_userId_key"
    ON "restaurant_staff"("restaurantId", "userId");
CREATE INDEX "restaurant_staff_userId_isActive_idx"
    ON "restaurant_staff"("userId", "isActive");
CREATE UNIQUE INDEX "menu_categories_restaurantId_name_key"
    ON "menu_categories"("restaurantId", "name");
CREATE INDEX "menu_categories_restaurantId_isActive_sortOrder_idx"
    ON "menu_categories"("restaurantId", "isActive", "sortOrder");
CREATE UNIQUE INDEX "restaurant_tables_qrTokenHash_key"
    ON "restaurant_tables"("qrTokenHash");
CREATE UNIQUE INDEX "restaurant_tables_restaurantId_name_key"
    ON "restaurant_tables"("restaurantId", "name");
CREATE INDEX "restaurant_tables_restaurantId_isActive_idx"
    ON "restaurant_tables"("restaurantId", "isActive");
CREATE INDEX "table_sessions_restaurantId_status_openedAt_idx"
    ON "table_sessions"("restaurantId", "status", "openedAt");
CREATE INDEX "table_sessions_tableId_status_idx"
    ON "table_sessions"("tableId", "status");
CREATE UNIQUE INDEX "dining_orders_sessionId_idempotencyKey_key"
    ON "dining_orders"("sessionId", "idempotencyKey");
CREATE UNIQUE INDEX "dining_orders_sessionId_roundNumber_key"
    ON "dining_orders"("sessionId", "roundNumber");
CREATE INDEX "dining_orders_sessionId_createdAt_idx"
    ON "dining_orders"("sessionId", "createdAt");
CREATE INDEX "dining_orders_status_createdAt_idx"
    ON "dining_orders"("status", "createdAt");
CREATE INDEX "dining_order_items_orderId_idx"
    ON "dining_order_items"("orderId");
CREATE UNIQUE INDEX "session_payments_sessionId_key"
    ON "session_payments"("sessionId");
CREATE UNIQUE INDEX "table_sessions_tableId_open_key"
    ON "table_sessions"("tableId")
    WHERE "status" = 'OPEN';
CREATE INDEX "session_payments_createdAt_idx"
    ON "session_payments"("createdAt");
CREATE INDEX "menu_items_restaurantId_categoryId_idx"
    ON "menu_items"("restaurantId", "categoryId");

ALTER TABLE "menu_categories"
    ADD CONSTRAINT "menu_categories_taxRateBps_check"
    CHECK ("taxRateBps" BETWEEN 0 AND 10000);
ALTER TABLE "menu_items"
    ADD CONSTRAINT "menu_items_priceMinor_check"
    CHECK ("priceMinor" >= 0),
    ADD CONSTRAINT "menu_items_taxRateBps_check"
    CHECK ("taxRateBps" IS NULL OR "taxRateBps" BETWEEN 0 AND 10000);
ALTER TABLE "dining_orders"
    ADD CONSTRAINT "dining_orders_roundNumber_check"
    CHECK ("roundNumber" > 0);
ALTER TABLE "dining_order_items"
    ADD CONSTRAINT "dining_order_items_quantity_check"
    CHECK ("quantity" > 0),
    ADD CONSTRAINT "dining_order_items_priceMinor_check"
    CHECK ("unitPriceMinorSnapshot" >= 0 AND "lineSubtotalMinor" >= 0),
    ADD CONSTRAINT "dining_order_items_taxRateBps_check"
    CHECK ("taxRateBpsSnapshot" BETWEEN 0 AND 10000),
    ADD CONSTRAINT "dining_order_items_taxAmountMinor_check"
    CHECK ("taxAmountMinor" IS NULL OR "taxAmountMinor" >= 0);
ALTER TABLE "table_sessions"
    ADD CONSTRAINT "table_sessions_amounts_check"
    CHECK (
        ("subtotalMinor" IS NULL OR "subtotalMinor" >= 0) AND
        ("taxMinor" IS NULL OR "taxMinor" >= 0) AND
        ("totalMinor" IS NULL OR "totalMinor" >= 0)
    );
ALTER TABLE "session_payments"
    ADD CONSTRAINT "session_payments_amountMinor_check"
    CHECK ("amountMinor" >= 0);

ALTER TABLE "restaurant_staff"
    ADD CONSTRAINT "restaurant_staff_restaurantId_fkey"
    FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT "restaurant_staff_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "menu_categories"
    ADD CONSTRAINT "menu_categories_restaurantId_fkey"
    FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "menu_items"
    ADD CONSTRAINT "menu_items_categoryId_fkey"
    FOREIGN KEY ("categoryId") REFERENCES "menu_categories"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "restaurant_tables"
    ADD CONSTRAINT "restaurant_tables_restaurantId_fkey"
    FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "table_sessions"
    ADD CONSTRAINT "table_sessions_restaurantId_fkey"
    FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT "table_sessions_tableId_fkey"
    FOREIGN KEY ("tableId") REFERENCES "restaurant_tables"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "table_sessions_closedByUserId_fkey"
    FOREIGN KEY ("closedByUserId") REFERENCES "users"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "dining_orders"
    ADD CONSTRAINT "dining_orders_sessionId_fkey"
    FOREIGN KEY ("sessionId") REFERENCES "table_sessions"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT "dining_orders_approvedByUserId_fkey"
    FOREIGN KEY ("approvedByUserId") REFERENCES "users"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "dining_order_items"
    ADD CONSTRAINT "dining_order_items_orderId_fkey"
    FOREIGN KEY ("orderId") REFERENCES "dining_orders"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT "dining_order_items_menuItemId_fkey"
    FOREIGN KEY ("menuItemId") REFERENCES "menu_items"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "session_payments"
    ADD CONSTRAINT "session_payments_sessionId_fkey"
    FOREIGN KEY ("sessionId") REFERENCES "table_sessions"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT "session_payments_recordedByUserId_fkey"
    FOREIGN KEY ("recordedByUserId") REFERENCES "users"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
