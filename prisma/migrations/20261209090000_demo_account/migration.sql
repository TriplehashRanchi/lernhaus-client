-- The shared demo school is a normal creator marked isDemo; demo orders are marked testMode.
ALTER TABLE "Creator" ADD COLUMN "isDemo" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Order" ADD COLUMN "testMode" BOOLEAN NOT NULL DEFAULT false;
