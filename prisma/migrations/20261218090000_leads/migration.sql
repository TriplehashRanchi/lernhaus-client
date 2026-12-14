-- CreateTable
CREATE TABLE "Lead" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT '',
    "email" TEXT,
    "phone" TEXT,
    "status" TEXT NOT NULL DEFAULT 'NEW',
    "source" TEXT NOT NULL DEFAULT '',
    "interest" TEXT NOT NULL DEFAULT '',
    "message" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "extra" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Lead_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeadHook" (
    "creatorId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeadHook_pkey" PRIMARY KEY ("creatorId")
);

-- CreateIndex
CREATE INDEX "Lead_creatorId_createdAt_idx" ON "Lead"("creatorId", "createdAt");

-- CreateIndex
CREATE INDEX "Lead_creatorId_status_createdAt_idx" ON "Lead"("creatorId", "status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Lead_creatorId_email_key" ON "Lead"("creatorId", "email");

-- CreateIndex
CREATE UNIQUE INDEX "Lead_creatorId_phone_key" ON "Lead"("creatorId", "phone");

-- CreateIndex
CREATE UNIQUE INDEX "LeadHook_key_key" ON "LeadHook"("key");

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "Creator"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadHook" ADD CONSTRAINT "LeadHook_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "Creator"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Closed to Supabase's public web API, like every table (see 20261203090000_lock_public_api).
ALTER TABLE "Lead" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LeadHook" ENABLE ROW LEVEL SECURITY;
