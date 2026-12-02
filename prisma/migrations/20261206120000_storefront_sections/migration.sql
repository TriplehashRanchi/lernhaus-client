-- CreateEnum
CREATE TYPE "StorefrontSectionKind" AS ENUM ('ALL_OFFERS', 'OFFERS_GROUP');

-- CreateTable
CREATE TABLE "StorefrontSection" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "kind" "StorefrontSectionKind" NOT NULL,
    "title" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "visible" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "StorefrontSection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StorefrontSectionItem" (
    "sectionId" TEXT NOT NULL,
    "offerId" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "StorefrontSectionItem_pkey" PRIMARY KEY ("sectionId","offerId")
);

-- CreateIndex
CREATE INDEX "StorefrontSection_creatorId_position_idx" ON "StorefrontSection"("creatorId", "position");

-- CreateIndex
CREATE INDEX "StorefrontSectionItem_offerId_idx" ON "StorefrontSectionItem"("offerId");

-- AddForeignKey
ALTER TABLE "StorefrontSection" ADD CONSTRAINT "StorefrontSection_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "Creator"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StorefrontSectionItem" ADD CONSTRAINT "StorefrontSectionItem_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "StorefrontSection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StorefrontSectionItem" ADD CONSTRAINT "StorefrontSectionItem_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "Offer"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Closed to Supabase's public web API, like every table (see 20261203090000_lock_public_api).
ALTER TABLE "StorefrontSection" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "StorefrontSectionItem" ENABLE ROW LEVEL SECURITY;
