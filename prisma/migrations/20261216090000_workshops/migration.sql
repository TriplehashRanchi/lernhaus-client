-- Workshops: live sessions (Zoom or any meeting link) for buyers of chosen offers, one-off or recurring.
-- CreateTable
CREATE TABLE "Workshop" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "thumbnailUrl" TEXT,
    "platform" TEXT NOT NULL DEFAULT 'CUSTOM',
    "meetingUrl" TEXT NOT NULL,
    "zoomId" TEXT,
    "waitingRoom" BOOLEAN NOT NULL DEFAULT false,
    "autoRecording" BOOLEAN NOT NULL DEFAULT false,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "startsAt" TIMESTAMP(3) NOT NULL,
    "durationMin" INTEGER NOT NULL,
    "recurrence" JSONB,
    "upsellOfferId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Workshop_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkshopOffer" (
    "workshopId" TEXT NOT NULL,
    "offerId" TEXT NOT NULL,
    "excluded" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "WorkshopOffer_pkey" PRIMARY KEY ("workshopId","offerId")
);

-- CreateTable
CREATE TABLE "WorkshopOccurrence" (
    "id" TEXT NOT NULL,
    "workshopId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WorkshopOccurrence_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Workshop_creatorId_idx" ON "Workshop"("creatorId");

-- CreateIndex
CREATE INDEX "WorkshopOffer_offerId_idx" ON "WorkshopOffer"("offerId");

-- CreateIndex
CREATE INDEX "WorkshopOccurrence_workshopId_startsAt_idx" ON "WorkshopOccurrence"("workshopId", "startsAt");

-- CreateIndex
CREATE INDEX "WorkshopOccurrence_startsAt_idx" ON "WorkshopOccurrence"("startsAt");

-- AddForeignKey
ALTER TABLE "Workshop" ADD CONSTRAINT "Workshop_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "Creator"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Workshop" ADD CONSTRAINT "Workshop_upsellOfferId_fkey" FOREIGN KEY ("upsellOfferId") REFERENCES "Offer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkshopOffer" ADD CONSTRAINT "WorkshopOffer_workshopId_fkey" FOREIGN KEY ("workshopId") REFERENCES "Workshop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkshopOffer" ADD CONSTRAINT "WorkshopOffer_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "Offer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkshopOccurrence" ADD CONSTRAINT "WorkshopOccurrence_workshopId_fkey" FOREIGN KEY ("workshopId") REFERENCES "Workshop"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Locked like every other table: only the server (through Prisma) reads and writes them.
ALTER TABLE "Workshop" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WorkshopOffer" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WorkshopOccurrence" ENABLE ROW LEVEL SECURITY;
