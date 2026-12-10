import { db } from "@/lib/db";
import { deleteVideo } from "@/lib/bunny";
import { attachmentFolder } from "@/lib/chat";
import { resolveBuyerAccount } from "@/lib/fulfil";
import { questionImages } from "@/lib/qna";
import { deletePrivate, deletePublicUrls, listObjects, publicBase, publicUrl } from "@/lib/r2";
import { demoCreator } from "@/lib/demo/accounts";
import { DEMO_CREATOR_EMAIL, DEMO_EMAIL_DOMAIN, DEMO_STUDENT_EMAIL, isSampleStudentEmail } from "@/lib/demo/constants";
import { demoContent } from "@/lib/demo/content";
import { isProtectedKey, isProtectedVideo, withoutProtectedKeys } from "@/lib/demo/media";
import { checkContent, seedDemoSchool } from "@/lib/demo/seed";
import { isAcademy } from "@/lib/site";

// Empties the shared demo school and builds it again from content.js (the owner's admin button and the nightly cron).
// It runs against the live database, so every delete is limited to demo rows: what the demo creator owns, the orders
// and ledger of the demo creator's offers, and the sample students. A real buyer of a demo offer keeps their account
// and loses only the demo rows.
//
// No single transaction: each step can be repeated, so a reset that stopped half way is finished by running it again.
// Only one reset runs at a time; a second one started meanwhile throws. A mistake in content.js throws a "content.js: ..."
// error before anything is deleted, so the demo school stays as it was.
// Returns { creatorId, courses, students, orders }.
export async function resetDemo({ now = new Date(), deleteMedia = defaultDeleteMedia, content = demoContent } = {}) {
  // The demo school belongs to the marketplace. On an academy it would add a fake school to the customer's database.
  if (isAcademy()) throw new Error("There is no demo school on an academy");
  checkContent(content);
  const lease = await takeLease();
  if (!lease) throw new Error("A demo reset is already running");
  try {
    return await rebuild({ now, deleteMedia, content, startedAt: new Date() });
  } finally {
    await db.rateLimitHit.deleteMany({ where: { id: lease.id } }).catch((error) => console.error("Demo reset: could not release the lease", error?.message));
  }
}

async function rebuild({ now, deleteMedia, content, startedAt }) {
  // 1. The two accounts that /demo signs in to. They keep their sign-in accounts across resets.
  const creatorUser = (await resolveBuyerAccount({ name: "Demo Creator", email: DEMO_CREATOR_EMAIL, phone: null })).user;
  const student = (await resolveBuyerAccount({ name: "Demo Student", email: DEMO_STUDENT_EMAIL, phone: null })).user;
  // Never downgrade an ADMIN (as onboarding does).
  await db.user.updateMany({ where: { id: creatorUser.id, role: "STUDENT" }, data: { role: "CREATOR" } });
  // The phone number is the one thing a visitor can type into these accounts themselves (Settings).
  await db.user.updateMany({ where: { id: { in: [creatorUser.id, student.id] } }, data: { phone: null } });

  // Checked before anything is deleted, so a reset that cannot finish leaves the demo school as it was.
  const old = await demoCreator();
  if (old && !old.isDemo) throw new Error("The creator on the demo address is not marked as the demo school; not deleting it");
  const slug = content.school.slug;
  const holder = await db.creator.findUnique({ where: { slug }, select: { id: true } });
  if (holder && holder.id !== old?.id) throw new Error(`The demo slug ${slug} belongs to another creator`);

  // 2. The old school's uploads are noted before its rows go.
  const media = old ? await storedMedia(old.id) : { videos: [], privateKeys: [], publicUrls: [], chatFolders: [] };

  // 3. Delete. An order blocks the delete of its offer, and a ledger row is not deleted with its order.
  if (old) {
    await db.ledgerEntry.deleteMany({ where: { order: { offer: { creatorId: old.id } } } });
    await db.order.deleteMany({ where: { offer: { creatorId: old.id } } });
  }
  await deleteSampleStudents([creatorUser.id, student.id]);
  // Everything else the demo creator owns goes with it: courses (with enrolments, progress, certificates and
  // questions), offers, community, chats, points and badges, affiliates. That also takes every row the demo student
  // and real buyers had in the demo school, so there is nothing left over to remove by hand (step 4).
  if (old) await db.creator.deleteMany({ where: { id: old.id, isDemo: true } });

  // 5. The new school.
  const creator = await db.creator.create({ data: { userId: creatorUser.id, slug, displayName: content.school.displayName, isDemo: true } });
  const counts = await seedDemoSchool({ creatorId: creator.id, studentUserId: student.id, now, content });

  // 6. The old uploads, last and best effort: the school works whatever happens here. Besides what the old rows
  // pointed at, the demo accounts' own folders are swept of anything the new school does not use (pictures in rich
  // text, badge icons, certificate logos, uploads that were never saved). Files written after the reset started stay.
  try {
    const owners = [creatorUser.id, student.id];
    await deleteMedia({
      videos: media.videos,
      privateKeys: media.privateKeys,
      publicUrls: media.publicUrls,
      folders: { private: [...owners.map((id) => `${id}/`), ...media.chatFolders], public: owners.map((id) => `${id}/`) },
      keep: await keptKeys(creator.id, owners),
      before: startedAt,
    });
  } catch (error) {
    console.error("Demo reset: could not delete the old uploads", error?.message);
  }

  return { creatorId: creator.id, ...counts };
}

// A lease row in the rate limiter's table, so it holds across server instances and the connection pool. It is taken
// under a transaction-level advisory lock (released with the transaction, on the same connection), so two resets
// cannot both see "no lease" and take one. A reset that crashed leaves a lease that runs out after LEASE_MS.
const LEASE_KEY = "demo-reset:running";
const LEASE_MS = 5 * 60 * 1000;

async function takeLease() {
  return db.$transaction(async (tx) => {
    const [{ locked }] = await tx.$queryRaw`SELECT pg_try_advisory_xact_lock(hashtext(${LEASE_KEY})) AS locked`;
    if (!locked) return null;
    const running = await tx.rateLimitHit.findFirst({ where: { key: LEASE_KEY, createdAt: { gt: new Date(Date.now() - LEASE_MS) } } });
    if (running) return null;
    return tx.rateLimitHit.create({ data: { key: LEASE_KEY } });
  });
}

// The sample students the seed makes (student-<n>@demo.invalid), never one of the two accounts, a creator, or
// someone tied to a real school (a real creator can invite any address as an affiliate).
async function deleteSampleStudents(accountIds) {
  const candidates = await db.user.findMany({
    where: { email: { startsWith: "student-", mode: "insensitive" }, AND: { email: { endsWith: `@${DEMO_EMAIL_DOMAIN}`, mode: "insensitive" } } },
    select: { id: true, email: true },
  });
  const ids = candidates.filter((u) => isSampleStudentEmail(u.email)).map((u) => u.id);
  if (!ids.length) return;
  await db.user.deleteMany({
    where: {
      id: { in: ids, notIn: accountIds },
      creator: { is: null },
      affiliations: { every: { creator: { isDemo: true } } },
      enrollments: { every: { course: { creator: { isDemo: true } } } },
    },
  });
}

const base = () => `${publicBase()}/`;
const keyOfUrl = (url) => (typeof url === "string" && url.startsWith(base()) ? url.slice(base().length) : null);

// The files and videos the demo school's rows point at, without the shared samples (which every reset uses again).
//   videos: Bunny video ids. privateKeys: R2 keys in the private bucket. publicUrls: addresses in the public bucket.
//   chatFolders: the private folders of the school's chat rooms.
async function storedMedia(creatorId) {
  const ofLessons = { module: { course: { creatorId } } };
  const [lessons, attachments, questionPictures, postImages, messages, creator, courses, offers, channels, conversations] = await Promise.all([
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
    db.channel.findMany({ where: { creatorId }, select: { id: true, imageUrl: true } }),
    db.conversation.findMany({ where: { creatorId }, select: { id: true } }),
  ]);

  const publicUrls = [
    ...questionPictures,
    ...postImages.map((i) => i.url),
    creator?.avatarUrl,
    creator?.coverUrl,
    ...courses.map((c) => c.thumbnail),
    ...offers.map((o) => o.coverUrl),
    ...channels.map((c) => c.imageUrl),
  ].filter((url) => typeof url === "string" && url && !isProtectedKey(keyOfUrl(url)));

  return {
    videos: lessons.filter((l) => l.videoProvider === "BUNNY_STREAM" && l.videoRef && !isProtectedVideo(l.videoRef)).map((l) => l.videoRef),
    privateKeys: withoutProtectedKeys([...lessons.map((l) => l.filePath), ...attachments.map((a) => a.filePath), ...messages.map((m) => m.attachmentPath)]),
    publicUrls: [...new Set(publicUrls)],
    chatFolders: [...channels.map((c) => `${attachmentFolder("channel", c.id)}/`), ...conversations.map((c) => `${attachmentFolder("dm", c.id)}/`)],
  };
}

// What the folder sweep must leave: the files the new school uses, and the demo accounts' own pictures.
async function keptKeys(creatorId, userIds) {
  const school = await storedMedia(creatorId);
  const users = await db.user.findMany({ where: { id: { in: userIds } }, select: { avatarUrl: true } });
  return { private: school.privateKeys, public: [...school.publicUrls, ...users.map((u) => u.avatarUrl)].map(keyOfUrl).filter(Boolean) };
}

// Deletes them with the app's own helpers, which skip the shared samples and never throw; then sweeps the folders.
async function defaultDeleteMedia({ videos, privateKeys, publicUrls, folders, keep, before }) {
  await deletePublicUrls(publicUrls);
  await deletePrivate(privateKeys);
  await Promise.all(videos.map(deleteVideo));
  await sweepFolders({ folders, keep, before });
}

// Every object under the folders, except those kept and those written at or after `before`. Best effort, folder by
// folder: a failure is logged and the rest goes on.
async function sweepFolders({ folders, keep, before }) {
  for (const bucket of ["private", "public"]) {
    const kept = new Set(keep[bucket]);
    for (const prefix of folders[bucket]) {
      try {
        const keys = (await listObjects(bucket, prefix)).filter((o) => !kept.has(o.key) && !(o.modified >= before)).map((o) => o.key);
        if (bucket === "private") await deletePrivate(keys);
        else await deletePublicUrls(keys.map(publicUrl));
      } catch (error) {
        console.error(`Demo reset: could not sweep ${bucket} folder ${prefix}`, error?.message);
      }
    }
  }
}
