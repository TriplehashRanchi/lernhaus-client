-- CreateEnum
CREATE TYPE "LessonType" AS ENUM ('VIDEO', 'TEXT', 'LINK');

-- AlterTable
ALTER TABLE "Lesson" ADD COLUMN     "linkUrl" TEXT,
ADD COLUMN     "type" "LessonType" NOT NULL DEFAULT 'VIDEO';
