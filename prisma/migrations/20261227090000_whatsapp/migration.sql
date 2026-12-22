-- WhatsApp through Engazo: the school's number, its message templates, what was sent, and the events handled.
CREATE TABLE "WhatsappAccount" (
    "creatorId" TEXT NOT NULL,
    "numberId" TEXT NOT NULL,
    "phone" TEXT,
    "verifiedName" TEXT,
    "status" TEXT NOT NULL,
    "paymentUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WhatsappAccount_pkey" PRIMARY KEY ("creatorId")
);

CREATE TABLE "WhatsappTemplate" (
    "creatorId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "rejectedReason" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "enabledAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WhatsappTemplate_pkey" PRIMARY KEY ("creatorId","kind")
);

CREATE TABLE "WhatsappSend" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "dedupeKey" TEXT NOT NULL,
    "messageId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WhatsappSend_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "WhatsappEvent" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WhatsappEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "WhatsappTemplate_creatorId_name_idx" ON "WhatsappTemplate"("creatorId", "name");
CREATE UNIQUE INDEX "WhatsappSend_messageId_key" ON "WhatsappSend"("messageId");
CREATE UNIQUE INDEX "WhatsappSend_kind_dedupeKey_key" ON "WhatsappSend"("kind", "dedupeKey");
CREATE INDEX "WhatsappSend_creatorId_kind_status_idx" ON "WhatsappSend"("creatorId", "kind", "status");

ALTER TABLE "WhatsappAccount" ADD CONSTRAINT "WhatsappAccount_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "Creator"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WhatsappTemplate" ADD CONSTRAINT "WhatsappTemplate_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "Creator"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WhatsappSend" ADD CONSTRAINT "WhatsappSend_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "Creator"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Closed to Supabase's public web API, like every table (see 20261203090000_lock_public_api).
ALTER TABLE "WhatsappAccount" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WhatsappTemplate" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WhatsappSend" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WhatsappEvent" ENABLE ROW LEVEL SECURITY;
