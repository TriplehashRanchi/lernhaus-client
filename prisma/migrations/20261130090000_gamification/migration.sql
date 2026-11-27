-- CreateEnum
CREATE TYPE "PointAction" AS ENUM ('DAILY', 'LIKE', 'COMMENT', 'LESSON', 'PROGRESS', 'COMPLETION', 'MANUAL');

-- CreateTable
CREATE TABLE "GamificationSettings" (
    "creatorId" TEXT NOT NULL,
    "pointName" TEXT NOT NULL DEFAULT 'XP',
    "pointIcon" TEXT NOT NULL DEFAULT 'star',
    "showLeaderboard" BOOLEAN NOT NULL DEFAULT true,
    "dailyPoints" INTEGER NOT NULL DEFAULT 5,
    "likePoints" INTEGER NOT NULL DEFAULT 1,
    "commentPoints" INTEGER NOT NULL DEFAULT 2,
    "lessonPoints" INTEGER NOT NULL DEFAULT 10,
    "progressPoints" INTEGER NOT NULL DEFAULT 5,
    "completionPoints" INTEGER NOT NULL DEFAULT 100,

    CONSTRAINT "GamificationSettings_pkey" PRIMARY KEY ("creatorId")
);

-- CreateTable
CREATE TABLE "GamificationCourse" (
    "courseId" TEXT NOT NULL,
    "enabledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GamificationCourse_pkey" PRIMARY KEY ("courseId")
);

-- CreateTable
CREATE TABLE "PointEvent" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "userId" UUID NOT NULL,
    "action" "PointAction" NOT NULL,
    "dedupeKey" TEXT NOT NULL,
    "points" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PointEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Badge" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "icon" TEXT NOT NULL,
    "threshold" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Badge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BadgeAward" (
    "badgeId" TEXT NOT NULL,
    "userId" UUID NOT NULL,
    "revoked" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BadgeAward_pkey" PRIMARY KEY ("badgeId","userId")
);

-- CreateIndex
CREATE INDEX "PointEvent_creatorId_createdAt_idx" ON "PointEvent"("creatorId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "PointEvent_creatorId_userId_action_dedupeKey_key" ON "PointEvent"("creatorId", "userId", "action", "dedupeKey");

-- CreateIndex
CREATE INDEX "Badge_creatorId_idx" ON "Badge"("creatorId");

-- CreateIndex
CREATE INDEX "BadgeAward_userId_idx" ON "BadgeAward"("userId");

-- AddForeignKey
ALTER TABLE "GamificationSettings" ADD CONSTRAINT "GamificationSettings_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "Creator"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GamificationCourse" ADD CONSTRAINT "GamificationCourse_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PointEvent" ADD CONSTRAINT "PointEvent_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "Creator"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PointEvent" ADD CONSTRAINT "PointEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Badge" ADD CONSTRAINT "Badge_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "Creator"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BadgeAward" ADD CONSTRAINT "BadgeAward_badgeId_fkey" FOREIGN KEY ("badgeId") REFERENCES "Badge"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BadgeAward" ADD CONSTRAINT "BadgeAward_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

