-- A school's HashCal connection (see src/lib/hashcal-account.js).
CREATE TABLE "HashcalAccount" (
    "creatorId" TEXT NOT NULL,
    "apiKeyEnc" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "last4" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HashcalAccount_pkey" PRIMARY KEY ("creatorId")
);

ALTER TABLE "HashcalAccount" ADD CONSTRAINT "HashcalAccount_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "Creator"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "HashcalAccount" ENABLE ROW LEVEL SECURITY;
