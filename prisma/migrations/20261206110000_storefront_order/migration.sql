-- The order of offers on the storefront.
ALTER TABLE "Offer" ADD COLUMN     "storefrontPosition" INTEGER NOT NULL DEFAULT 0;
