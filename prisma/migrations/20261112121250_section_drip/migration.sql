/*
  Warnings:

  - You are about to drop the column `dripAfterDays` on the `Lesson` table. All the data in the column will be lost.

*/
-- CreateEnum
CREATE TYPE "DripType" AS ENUM ('NO_DRIP', 'ENROLMENT_DATE', 'SPECIFIC_DATE', 'COMPLETION');

-- AlterTable
ALTER TABLE "Course" ADD COLUMN     "dripType" "DripType" NOT NULL DEFAULT 'ENROLMENT_DATE';

-- AlterTable
ALTER TABLE "Lesson" DROP COLUMN "dripAfterDays";

-- AlterTable
ALTER TABLE "Module" ADD COLUMN     "dripAfterDays" INTEGER,
ADD COLUMN     "dripAt" TIMESTAMP(3);
