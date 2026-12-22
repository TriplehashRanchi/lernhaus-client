-- WhatsApp templates the school writes itself, and the event each one is used for.
-- The first version kept one fixed template per message; it was never live (only a sandbox test row), so the
-- table is made again in its new shape.
DROP TABLE "WhatsappTemplate";

CREATE TABLE "WhatsappTemplate" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "buttonText" TEXT,
    "buttonUrl" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "rejectedReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WhatsappTemplate_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "WhatsappAutomation" (
    "creatorId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "templateId" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "enabledAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WhatsappAutomation_pkey" PRIMARY KEY ("creatorId","kind")
);

CREATE UNIQUE INDEX "WhatsappTemplate_creatorId_name_key" ON "WhatsappTemplate"("creatorId", "name");
CREATE INDEX "WhatsappTemplate_creatorId_kind_idx" ON "WhatsappTemplate"("creatorId", "kind");
CREATE INDEX "WhatsappAutomation_templateId_idx" ON "WhatsappAutomation"("templateId");

ALTER TABLE "WhatsappTemplate" ADD CONSTRAINT "WhatsappTemplate_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "Creator"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WhatsappAutomation" ADD CONSTRAINT "WhatsappAutomation_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "Creator"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WhatsappAutomation" ADD CONSTRAINT "WhatsappAutomation_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "WhatsappTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- When the buyer agreed at checkout to get updates on WhatsApp (empty: they did not).
ALTER TABLE "Order" ADD COLUMN "whatsappConsentAt" TIMESTAMP(3);

-- Closed to Supabase's public web API, like every table (see 20261203090000_lock_public_api).
ALTER TABLE "WhatsappTemplate" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WhatsappAutomation" ENABLE ROW LEVEL SECURITY;
