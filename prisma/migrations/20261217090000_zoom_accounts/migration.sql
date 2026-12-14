-- Each creator can connect their own Zoom account for in-built Zoom workshops.
-- CreateTable
CREATE TABLE "ZoomAccount" (
    "creatorId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "clientSecretEnc" TEXT NOT NULL,
    "hostEmail" TEXT,
    "zoomEmail" TEXT,
    "zoomName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ZoomAccount_pkey" PRIMARY KEY ("creatorId")
);

-- AddForeignKey
ALTER TABLE "ZoomAccount" ADD CONSTRAINT "ZoomAccount_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "Creator"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Locked like every other table.
ALTER TABLE "ZoomAccount" ENABLE ROW LEVEL SECURITY;
