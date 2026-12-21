-- New automatic emails: 10% and 50% progress, failed purchase, and eight workshop emails.
ALTER TYPE "EmailKind" ADD VALUE 'PROGRESS_10';
ALTER TYPE "EmailKind" ADD VALUE 'PROGRESS_50';
ALTER TYPE "EmailKind" ADD VALUE 'PURCHASE_FAILED';
ALTER TYPE "EmailKind" ADD VALUE 'WORKSHOP_SCHEDULED';
ALTER TYPE "EmailKind" ADD VALUE 'WORKSHOP_RECURRING';
ALTER TYPE "EmailKind" ADD VALUE 'WORKSHOP_RESCHEDULED';
ALTER TYPE "EmailKind" ADD VALUE 'WORKSHOP_CANCELLED';
ALTER TYPE "EmailKind" ADD VALUE 'WORKSHOP_REMIND_24H';
ALTER TYPE "EmailKind" ADD VALUE 'WORKSHOP_REMIND_30M';
ALTER TYPE "EmailKind" ADD VALUE 'WORKSHOP_REMIND_15M';
ALTER TYPE "EmailKind" ADD VALUE 'WORKSHOP_FOLLOWUP';

-- What still has to be emailed about a workshop that was scheduled, rescheduled or cancelled.
CREATE TABLE "WorkshopNotice" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "kind" "EmailKind" NOT NULL,
    "title" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "oldStartsAt" TIMESTAMP(3),
    "timezone" TEXT NOT NULL,
    "durationMin" INTEGER NOT NULL,
    "sessions" INTEGER NOT NULL DEFAULT 1,
    "recurrence" JSONB,
    "offers" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WorkshopNotice_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "WorkshopNotice_creatorId_kind_createdAt_idx" ON "WorkshopNotice"("creatorId", "kind", "createdAt");

ALTER TABLE "WorkshopNotice" ADD CONSTRAINT "WorkshopNotice_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "Creator"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Only the server reads this table: no policies, so the public API cannot touch it.
ALTER TABLE "WorkshopNotice" ENABLE ROW LEVEL SECURITY;
