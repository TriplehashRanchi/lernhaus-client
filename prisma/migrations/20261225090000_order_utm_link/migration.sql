-- An order keeps the full UTM link the buyer arrived through.
ALTER TABLE "Order" ADD COLUMN "utmLink" TEXT;
