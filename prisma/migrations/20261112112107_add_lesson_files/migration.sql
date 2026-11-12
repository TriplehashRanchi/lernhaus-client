-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "LessonType" ADD VALUE 'AUDIO';
ALTER TYPE "LessonType" ADD VALUE 'IMAGE';
ALTER TYPE "LessonType" ADD VALUE 'PDF';

-- AlterTable
ALTER TABLE "Lesson" ADD COLUMN     "fileMime" TEXT,
ADD COLUMN     "fileName" TEXT,
ADD COLUMN     "filePath" TEXT,
ADD COLUMN     "fileSize" INTEGER;
