-- CreateEnum
CREATE TYPE "StorefrontLayout" AS ENUM ('CARDS', 'LIST');

-- AlterTable
ALTER TABLE "StorefrontSection" ADD COLUMN     "layout" "StorefrontLayout" NOT NULL DEFAULT 'CARDS';

