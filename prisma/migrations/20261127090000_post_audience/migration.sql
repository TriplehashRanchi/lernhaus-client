-- AlterTable
ALTER TABLE "Post" ADD COLUMN     "audienceAll" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "PostCourse" (
    "postId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,

    CONSTRAINT "PostCourse_pkey" PRIMARY KEY ("postId","courseId")
);

-- CreateIndex
CREATE INDEX "PostCourse_courseId_idx" ON "PostCourse"("courseId");

-- AddForeignKey
ALTER TABLE "PostCourse" ADD CONSTRAINT "PostCourse_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostCourse" ADD CONSTRAINT "PostCourse_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

