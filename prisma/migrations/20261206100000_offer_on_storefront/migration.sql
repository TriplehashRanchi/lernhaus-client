-- Creators choose which offers are listed on their storefront.
ALTER TABLE "Offer" ADD COLUMN     "showOnStorefront" BOOLEAN NOT NULL DEFAULT true;
