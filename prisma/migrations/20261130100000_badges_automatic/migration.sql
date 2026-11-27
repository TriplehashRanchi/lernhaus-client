-- AlterTable
ALTER TABLE "Badge" ALTER COLUMN "threshold" SET NOT NULL;

-- AlterTable
ALTER TABLE "BadgeAward" DROP COLUMN "revoked";

