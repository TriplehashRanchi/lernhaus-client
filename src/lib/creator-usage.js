import { db } from "@/lib/db";
import { isAcademy } from "@/lib/site";
import { bunnyUsage } from "@/lib/bunny-usage";
import { emailsThisMonth } from "@/lib/email-usage";

// This month's video and email use of one creator, for their Usage page and for /admin/usage.
// An academy owns its whole library. On the marketplace the library is shared, so only the videos in the
// creator's own courses count.
export async function creatorUsage(creator, pricing) {
  const [video, emails] = await Promise.all([videoUsage(creator, pricing), emailsThisMonth(creator.id)]);
  return { ...video, emails };
}

async function videoUsage(creator, pricing) {
  let videoIds = null;
  if (!isAcademy()) {
    const lessons = await db.lesson.findMany({
      where: { videoProvider: "BUNNY_STREAM", videoRef: { not: null }, module: { course: { creatorId: creator.id } } },
      select: { videoRef: true },
    });
    videoIds = lessons.map((l) => l.videoRef);
    if (videoIds.length === 0) return { ok: true, storageBytes: 0, videoCount: 0, watchSeconds: 0, bandwidthGb: 0, month: new Date() };
  }
  return bunnyUsage({ videoIds, streamMbps: pricing.streamMbps });
}
