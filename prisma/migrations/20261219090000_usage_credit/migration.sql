-- CreateTable
CREATE TABLE "UsageCredit" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "amountInr" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "paymentLinkId" TEXT NOT NULL,
    "shortUrl" TEXT NOT NULL,
    "razorpayPaymentId" TEXT,
    "testMode" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paidAt" TIMESTAMP(3),

    CONSTRAINT "UsageCredit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UsageMonth" (
    "creatorId" TEXT NOT NULL,
    "month" TIMESTAMP(3) NOT NULL,
    "totalInr" INTEGER NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UsageMonth_pkey" PRIMARY KEY ("creatorId","month")
);

-- CreateIndex
CREATE UNIQUE INDEX "UsageCredit_paymentLinkId_key" ON "UsageCredit"("paymentLinkId");

-- CreateIndex
CREATE INDEX "UsageCredit_creatorId_status_createdAt_idx" ON "UsageCredit"("creatorId", "status", "createdAt");

-- AddForeignKey
ALTER TABLE "UsageCredit" ADD CONSTRAINT "UsageCredit_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "Creator"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UsageMonth" ADD CONSTRAINT "UsageMonth_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "Creator"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Closed to Supabase's public web API, like every table (see 20261203090000_lock_public_api).
ALTER TABLE "UsageCredit" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "UsageMonth" ENABLE ROW LEVEL SECURITY;
