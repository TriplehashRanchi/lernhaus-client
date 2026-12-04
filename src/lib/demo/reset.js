import { db } from "@/lib/db";
import { deleteVideo } from "@/lib/bunny";
import { resolveBuyerAccount } from "@/lib/fulfil";
import { questionImages } from "@/lib/qna";
import { deletePrivate, deletePublicUrls, publicBase } from "@/lib/r2";
import { demoCreator } from "@/lib/demo/accounts";
import { DEMO_CREATOR_EMAIL, DEMO_EMAIL_DOMAIN, DEMO_STUDENT_EMAIL } from "@/lib/demo/constants";
import { demoContent } from "@/lib/demo/content";
import { isProtectedKey, isProtectedVideo, withoutProtectedKeys } from "@/lib/demo/media";
import { seedDemoSchool } from "@/lib/demo/seed";

// Empties the shared demo school and builds it again from content.js (the owner's admin button and the nightly cron).
// It runs against the live database, so every delete is limited to demo rows: what the demo creator owns, the orders
// and ledger of the demo creator's offers, and users on the demo domain other than the two demo accounts. A real
// buyer of a demo offer keeps their account and loses only the demo rows.
//
// No single transaction: each step can be repeated, so a reset that stopped half way is finished by running it again.
// Returns { creatorId, courses, students, orders }.
export async function resetDemo({ now = new Date(), deleteMedia = defaultDeleteMedia } = {}) {
  // 1. The two accounts that /demo signs in to. They keep their sign-in accounts across resets.
  const creatorUser = (await resolveBuyerAccount({ name: "Demo Creator", email: DEMO_CREATOR_EMAIL, phone: null })).user;
  const student = (await resolveBuyerAccount({ name: "Demo Student", email: DEMO_STUDENT_EMAIL, phone: null })).user;
  // Never downgrade an ADMIN (as onboarding does).
  await db.user.updateMany({ where: { id: creatorUser.id, role: "STUDENT" }, data: { role: "CREATOR" } });

  // 2. The old school's uploads are noted before its rows go (3).
  let media = { videos: [], privateKeys: [], publicUrls: [] };
  const old = await demoCreator();
  if (old) {
    if (!old.isDemo) throw new Error("The creator on the demo address is not marked as the demo school; not deleting it");
    media = await storedMedia(old.id);
    // An order blocks the delete of its offer, and a ledger row is not deleted with its order.
    await db.ledgerEntry.deleteMany({ where: { order: { offer: { creatorId: old.id } } } });
    await db.order.deleteMany({ where: { offer: { creatorId: old.id } } });
  }
  // The sample students (and anyone else on the demo domain). Never a creator, and never someone tied to a real
  // school: checkout refuses demo addresses, but a real creator can still invite one as an affiliate, and deleting
  // that user would take the creator's affiliate rows with it.
  await db.user.deleteMany({
    where: {
      email: { endsWith: `@${DEMO_EMAIL_DOMAIN}`, mode: "insensitive" },
      id: { notIn: [creatorUser.id, student.id] },
      creator: { is: null },
      affiliations: { every: { creator: { isDemo: true } } },
      enrollments: { every: { course: { creator: { isDemo: true } } } },
    },
  });
  // Everything else the demo creator owns goes with it: courses (with enrolments, progress, certificates and
  // questions), offers, community, chats, points and badges, affiliates. That also takes every row the demo student
  // and real buyers had in the demo school, so there is nothing left over to remove by hand (step 4).
  if (old) await db.creator.deleteMany({ where: { id: old.id, isDemo: true } });

  // 5. The new school.
  const creator = await db.creator.create({
    data: { userId: creatorUser.id, slug: demoContent.school.slug, displayName: demoContent.school.displayName, isDemo: true },
  });
  const counts = await seedDemoSchool({ creatorId: creator.id, studentUserId: student.id, now, content: demoContent });

  // 6. The old uploads, last and best effort: the school works whatever happens here.
  try {
    await deleteMedia(media);
  } catch (error) {
    console.error("Demo reset: could not delete the old uploads", error?.message);
  }

  return { creatorId: creator.id, ...counts };
}

// The files and videos the demo school's rows point at, without the shared samples (which every reset uses again).
//   videos: Bunny video ids. privateKeys: R2 keys in the private bucket. publicUrls: addresses in the public bucket.
async function storedMedia(creatorId) {
  const ofLessons = { module: { course: { creatorId } } };
  const [lessons, attachments, questionPictures, postImages, messages, creator, courses, offers, channels] = await Promise.all([
    db.lesson.findMany({ where: ofLessons, select: { videoProvider: true, videoRef: true, filePath: true } }),
    db.lessonAttachment.findMany({ where: { lesson: ofLessons }, select: { filePath: true } }),
    questionImages(ofLessons),
    db.postImage.findMany({ where: { post: { creatorId } }, select: { url: true } }),
    db.chatMessage.findMany({
      where: { attachmentPath: { not: null }, OR: [{ channel: { creatorId } }, { conversation: { creatorId } }] },
      select: { attachmentPath: true },
    }),
    db.creator.findUnique({ where: { id: creatorId }, select: { avatarUrl: true, coverUrl: true } }),
    db.course.findMany({ where: { creatorId }, select: { thumbnail: true } }),
    db.offer.findMany({ where: { creatorId }, select: { coverUrl: true } }),
    db.channel.findMany({ where: { creatorId }, select: { imageUrl: true } }),
  ]);

  const base = `${publicBase()}/`;
  const publicUrls = [
    ...questionPictures,
    ...postImages.map((i) => i.url),
    creator?.avatarUrl,
    creator?.coverUrl,
    ...courses.map((c) => c.thumbnail),
    ...offers.map((o) => o.coverUrl),
    ...channels.map((c) => c.imageUrl),
  ].filter((url) => typeof url === "string" && url && !(url.startsWith(base) && isProtectedKey(url.slice(base.length))));

  return {
    videos: lessons.filter((l) => l.videoProvider === "BUNNY_STREAM" && l.videoRef && !isProtectedVideo(l.videoRef)).map((l) => l.videoRef),
    privateKeys: withoutProtectedKeys([...lessons.map((l) => l.filePath), ...attachments.map((a) => a.filePath), ...messages.map((m) => m.attachmentPath)]),
    publicUrls: [...new Set(publicUrls)],
  };
}

// Deletes them with the app's own helpers, which also skip the shared samples and never throw.
async function defaultDeleteMedia({ videos, privateKeys, publicUrls }) {
  await deletePublicUrls(publicUrls);
  await deletePrivate(privateKeys);
  await Promise.all(videos.map(deleteVideo));
}
