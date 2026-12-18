-- An offer can ask extra questions at checkout and carry a tracking script; an order keeps the buyer's answers.
ALTER TABLE "Offer" ADD COLUMN "customFields" JSONB, ADD COLUMN "customScript" TEXT, ADD COLUMN "redirectDelaySec" INTEGER NOT NULL DEFAULT 0, ADD COLUMN "buttonText" TEXT, ADD COLUMN "buttonUrl" TEXT, ADD COLUMN "buttonHidden" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Order" ADD COLUMN "answers" JSONB;
