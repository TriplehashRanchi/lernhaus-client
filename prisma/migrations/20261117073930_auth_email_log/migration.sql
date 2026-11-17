-- CreateTable
CREATE TABLE "AuthEmailLog" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "ip" TEXT,
    "kind" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuthEmailLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AuthEmailLog_email_createdAt_idx" ON "AuthEmailLog"("email", "createdAt");

-- CreateIndex
CREATE INDEX "AuthEmailLog_ip_createdAt_idx" ON "AuthEmailLog"("ip", "createdAt");
