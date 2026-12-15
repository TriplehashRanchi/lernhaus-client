-- AlterTable
ALTER TABLE "Lead" ADD COLUMN     "callCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "lastCalledAt" TIMESTAMP(3),
ADD COLUMN     "nextFollowUpAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "LeadCall" (
    "id" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "byUserId" UUID,
    "byName" TEXT NOT NULL DEFAULT '',
    "outcome" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "durationSec" INTEGER,
    "followUpAt" TIMESTAMP(3),
    "calledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeadCall_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LeadCall_leadId_calledAt_idx" ON "LeadCall"("leadId", "calledAt");

-- CreateIndex
CREATE INDEX "LeadCall_creatorId_calledAt_idx" ON "LeadCall"("creatorId", "calledAt");

-- CreateIndex
CREATE INDEX "Lead_creatorId_nextFollowUpAt_idx" ON "Lead"("creatorId", "nextFollowUpAt");

-- AddForeignKey
ALTER TABLE "LeadCall" ADD CONSTRAINT "LeadCall_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Closed to Supabase's public web API, like every table (see 20261203090000_lock_public_api).
ALTER TABLE "LeadCall" ENABLE ROW LEVEL SECURITY;
