"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireModule } from "@/lib/auth";
import { saveCourseOrder } from "@/lib/curriculum-order";
import { cleanDescription } from "@/lib/lesson-description";
import { questionImages } from "@/lib/qna";
import { slugify } from "@/lib/slug";
import { readImage, uploadPublicImage } from "@/lib/storage";
import { isRichEmpty, sanitizeRichText } from "@/lib/rich-text";
import { parseVideoUrl, parseWebUrl } from "@/lib/video";
import { youtubeLengthSeconds } from "@/lib/youtube-length";
import { rateLimit, waitText } from "@/lib/rate-limit";
import { MAX_VIDEO_BYTES, bunnyConfigured, createUpload, deleteVideo, syncVideoStatus } from "@/lib/bunny";
import { checkLessonFile, isFileKind, safeFileName } from "@/lib/lesson-files";
import { MAX_ATTACHMENTS, attachmentContentType, checkAttachment, displayName } from "@/lib/lesson-attachments";
import { deletePrivate, deletePublicUrls, headPrivate, signedDownloadUrl, signedUploadUrl } from "@/lib/r2";
import { fromIstInput, isDripType, parseDripDays } from "@/lib/drip";
import {
  courseBlockers,
  courseTitleSchema,
  lessonTitleSchema,
  LESSON_TEXT_MAX,
  sectionTitleSchema,
  toMinutes,
} from "@/lib/courses";

const PATH = "/dashboard/courses";

function firstError(parsed) {
  return parsed.error.issues[0]?.message ?? "Invalid value";
}

async function uniqueCourseSlug(creatorId, base) {
  const root = slugify(base) || "course";
  const padded = root.length < 3 ? `${root}-course` : root;
  for (let i = 0; i < 20; i++) {
    const candidate = i === 0 ? padded : `${padded.slice(0, 24)}-${i + 1}`;
    const taken = await db.course.findUnique({
      where: { creatorId_slug: { creatorId, slug: candidate } },
      select: { id: true },
    });
    if (!taken) return candidate;
  }
  return `${padded.slice(0, 20)}-${Date.now().toString(36)}`;
}

// Ownership helpers: every action loads the row through the signed-in creator.
const ownCourse = (creatorId, id, extra = {}) =>
  db.course.findFirst({ where: { id, creatorId }, ...extra });
const ownModule = (creatorId, id) =>
  db.module.findFirst({ where: { id, course: { creatorId } }, select: { id: true, courseId: true } });
const ownLesson = (creatorId, id) =>
  db.lesson.findFirst({
    where: { id, module: { course: { creatorId } } },
    select: {
      id: true,
      moduleId: true,
      filePath: true,
      title: true,
      videoProvider: true,
      videoRef: true,
      durationSec: true,
      module: { select: { courseId: true } },
    },
  });

// Bunny video ids of the lessons matching a filter (read before the lessons are deleted).
async function bunnyVideosOf(where) {
  const rows = await db.lesson.findMany({
    where: { ...where, videoProvider: "BUNNY_STREAM", videoRef: { not: null } },
    select: { videoRef: true },
  });
  return rows.map((r) => r.videoRef);
}

// R2 keys of the attachments of the lessons matching a filter (read before the lessons are deleted).
async function attachmentPathsOf(lessonWhere) {
  const rows = await db.lessonAttachment.findMany({ where: { lesson: lessonWhere }, select: { filePath: true } });
  return rows.map((r) => r.filePath);
}

// Best-effort cleanup of lesson files on R2; a failure must never block the user action.
async function removeStoredFiles(paths) {
  await deletePrivate(paths);
}

// Offers this creator owns that can receive a course (not archived).
async function usableOffers(creatorId, ids) {
  if (!ids.length) return [];
  return db.offer.findMany({
    where: { id: { in: ids }, creatorId, status: { not: "ARCHIVED" } },
    select: { id: true },
  });
}

function parseIds(value) {
  try {
    const parsed = JSON.parse(String(value ?? "[]"));
    return Array.isArray(parsed) ? [...new Set(parsed.filter((v) => typeof v === "string"))] : [];
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------- courses

export async function createCourse(title, offerIds) {
  const { creator } = await requireModule("courses", PATH);
  const t = courseTitleSchema.safeParse(title);
  if (!t.success) return { error: firstError(t), field: "title" };
  const ids = Array.isArray(offerIds) ? [...new Set(offerIds.filter((v) => typeof v === "string"))] : [];
  if (ids.length === 0) return { error: "Link at least one offer to this course", field: "offers" };
  const offers = await usableOffers(creator.id, ids);
  if (offers.length !== ids.length) return { error: "One of the selected offers is not available", field: "offers" };

  const slug = await uniqueCourseSlug(creator.id, t.data);
  try {
    const course = await db.$transaction(async (tx) => {
      const created = await tx.course.create({
        data: {
          creatorId: creator.id,
          title: t.data,
          slug,
          // Every new course starts with one section holding one chapter, ready to fill in.
          modules: {
            create: {
              title: "Introduction",
              position: 0,
              lessons: { create: { title: "Introduction", position: 0, type: "TEXT" } },
            },
          },
        },
        select: { id: true },
      });
      for (const offerId of ids) {
        const last = await tx.offerItem.aggregate({ where: { offerId }, _max: { position: true } });
        await tx.offerItem.create({
          data: { offerId, courseId: created.id, position: (last._max.position ?? -1) + 1 },
        });
      }
      return created;
    });
    revalidatePath(PATH);
    return { ok: true, id: course.id };
  } catch (e) {
    console.error("createCourse failed", e);
    return { error: "Could not create the course. Please try again." };
  }
}

// Information tab: title, description, duration, cover, linked offers.
export async function saveCourseInfo(id, formData) {
  const { user, creator } = await requireModule("courses", PATH);
  const course = await ownCourse(creator.id, id, {
    include: { offerItems: { select: { offerId: true } } },
  });
  if (!course) return { error: "This course no longer exists." };

  const fieldErrors = {};
  const title = courseTitleSchema.safeParse(formData.get("title"));
  if (!title.success) fieldErrors.title = firstError(title);

  const description = sanitizeRichText(formData.get("description"));
  if (description.length > 20000) fieldErrors.description = "The description is too long";

  const minutes = toMinutes(formData.get("durationHours"), formData.get("durationMinutes"));
  if (minutes.error) fieldErrors.duration = minutes.error;

  const wanted = parseIds(formData.get("offerIds"));
  if (wanted.length === 0) fieldErrors.offers = "Keep at least one offer linked";

  const current = course.offerItems.map((o) => o.offerId);
  const toAdd = wanted.filter((o) => !current.includes(o));
  const toRemove = current.filter((o) => !wanted.includes(o));
  if (toAdd.length) {
    const ok = await usableOffers(creator.id, toAdd);
    if (ok.length !== toAdd.length) fieldErrors.offers = "One of the selected offers is not available";
  }

  let coverUrl;
  const image = await readImage(formData.get("cover"));
  if (image.error) fieldErrors.cover = image.error;

  if (Object.keys(fieldErrors).length) {
    return { error: "Please fix the highlighted fields.", fieldErrors };
  }

  try {
    if (!image.empty) {
      coverUrl = await uploadPublicImage(user.id, image, "course-cover");
    } else if (formData.get("removeCover") === "1") {
      coverUrl = null;
    }
  } catch {
    return { error: "Could not upload the cover image. Please try again.", fieldErrors: { cover: "Upload failed" } };
  }

  try {
    await db.$transaction(async (tx) => {
      await tx.course.update({
        where: { id },
        data: {
          title: title.data,
          description: description || null,
          durationMin: minutes.value,
          ...(coverUrl !== undefined ? { thumbnail: coverUrl } : {}),
        },
      });
      if (toRemove.length) {
        await tx.offerItem.deleteMany({ where: { courseId: id, offerId: { in: toRemove } } });
      }
      for (const offerId of toAdd) {
        const last = await tx.offerItem.aggregate({ where: { offerId }, _max: { position: true } });
        await tx.offerItem.create({
          data: { offerId, courseId: id, position: (last._max.position ?? -1) + 1 },
        });
      }
    });
    revalidatePath(PATH);
    return { ok: true };
  } catch (e) {
    console.error("saveCourseInfo failed", e);
    return { error: "Something went wrong while saving. Please try again." };
  }
}

export async function setCourseStatus(id, status) {
  const { creator } = await requireModule("courses", PATH);
  if (!["DRAFT", "PUBLISHED", "ARCHIVED"].includes(status)) return { error: "Unknown status." };
  const course = await ownCourse(creator.id, id, {
    include: { modules: { select: { lessons: { select: { id: true } } } }, offerItems: { select: { offerId: true } } },
  });
  if (!course) return { error: "This course no longer exists." };
  if (status === "PUBLISHED") {
    const blockers = courseBlockers(course);
    if (blockers.length) return { error: "This course is not ready to publish yet.", blockers };
  }
  await db.course.update({ where: { id }, data: { status } });
  revalidatePath(PATH);
  return { ok: true, status };
}

// Only drafts without students can be deleted; everything else is archived.
export async function deleteCourse(id) {
  const { creator } = await requireModule("courses", PATH);
  const course = await ownCourse(creator.id, id, {
    include: { _count: { select: { enrollments: true } } },
  });
  if (!course) return { error: "This course no longer exists." };
  if (course.status !== "DRAFT" || course._count.enrollments > 0) {
    return { error: "Only drafts with no students can be deleted. Archive this course instead." };
  }
  const files = await db.lesson.findMany({
    where: { module: { courseId: id }, filePath: { not: null } },
    select: { filePath: true },
  });
  const videos = await bunnyVideosOf({ module: { courseId: id } });
  const attached = await attachmentPathsOf({ module: { courseId: id } });
  const pictures = await questionImages({ module: { courseId: id } });
  await db.course.delete({ where: { id } });
  await deletePublicUrls(pictures);
  await removeStoredFiles([...files.map((f) => f.filePath), ...attached]);
  await Promise.all(videos.map(deleteVideo));
  revalidatePath(PATH);
  return { ok: true };
}

// ------------------------------------------------------------- curriculum

export async function addSection(courseId, title) {
  const { creator } = await requireModule("courses", PATH);
  const course = await ownCourse(creator.id, courseId, { select: { id: true } });
  if (!course) return { error: "This course no longer exists." };
  const t = sectionTitleSchema.safeParse(title);
  if (!t.success) return { error: firstError(t) };
  const last = await db.module.aggregate({ where: { courseId }, _max: { position: true } });
  const created = await db.module.create({
    data: { courseId, title: t.data, position: (last._max.position ?? -1) + 1 },
    select: { id: true },
  });
  return { ok: true, id: created.id };
}

export async function renameSection(moduleId, title) {
  const { creator } = await requireModule("courses", PATH);
  if (!(await ownModule(creator.id, moduleId))) return { error: "This section no longer exists." };
  const t = sectionTitleSchema.safeParse(title);
  if (!t.success) return { error: firstError(t) };
  await db.module.update({ where: { id: moduleId }, data: { title: t.data } });
  return { ok: true };
}

export async function deleteSection(moduleId) {
  const { creator } = await requireModule("courses", PATH);
  if (!(await ownModule(creator.id, moduleId))) return { error: "This section no longer exists." };
  const files = await db.lesson.findMany({
    where: { moduleId, filePath: { not: null } },
    select: { filePath: true },
  });
  const videos = await bunnyVideosOf({ moduleId });
  const attached = await attachmentPathsOf({ moduleId });
  const pictures = await questionImages({ moduleId });
  await db.module.delete({ where: { id: moduleId } });
  await deletePublicUrls(pictures);
  await removeStoredFiles([...files.map((f) => f.filePath), ...attached]);
  await Promise.all(videos.map(deleteVideo));
  return { ok: true };
}

// The new order after sections or chapters were dragged (see lib/curriculum-order.js).
export async function saveCurriculumOrder(courseId, layout) {
  const { creator } = await requireModule("courses", PATH);
  return saveCourseOrder({ creatorId: creator.id, courseId, layout });
}

export async function addLesson(moduleId, title, isFreePreview = false) {
  const { creator } = await requireModule("courses", PATH);
  if (!(await ownModule(creator.id, moduleId))) return { error: "This section no longer exists." };
  const t = lessonTitleSchema.safeParse(title);
  if (!t.success) return { error: firstError(t) };
  const last = await db.lesson.aggregate({ where: { moduleId }, _max: { position: true } });
  const created = await db.lesson.create({
    data: {
      moduleId,
      title: t.data,
      type: "VIDEO",
      isFreePreview: isFreePreview === true,
      position: (last._max.position ?? -1) + 1,
    },
    select: { id: true },
  });
  return { ok: true, id: created.id };
}

// One lesson at a time: title, type, content for that type, free preview and notes.
export async function saveLesson(lessonId, values) {
  const { creator } = await requireModule("courses", PATH);
  const existing = await ownLesson(creator.id, lessonId);
  if (!existing) return { error: "This lesson no longer exists." };

  const fieldErrors = {};
  const title = lessonTitleSchema.safeParse(values?.title);
  if (!title.success) fieldErrors.title = firstError(title);

  const type = ["VIDEO", "TEXT", "LINK", "AUDIO", "IMAGE", "PDF"].includes(values?.type) ? values.type : "VIDEO";

  const contentHtml = sanitizeRichText(values?.contentHtml, { images: true });
  if (contentHtml.length > LESSON_TEXT_MAX) fieldErrors.contentHtml = "The text is too long";

  const data = {
    title: title.success ? title.data : undefined,
    type,
  };

  // Only text lessons have a written body; other types no longer carry notes.
  if (type === "TEXT") data.contentHtml = isRichEmpty(contentHtml) ? null : contentHtml;
  if (type === "VIDEO") {
    const raw = String(values?.videoUrl ?? "").trim();
    if (raw === "") {
      // An uploaded video is only removed with its own Remove button, never by an empty link box.
      if (existing.videoProvider !== "BUNNY_STREAM") {
        data.videoProvider = null;
        data.videoRef = null;
        data.videoStatus = null;
      }
    } else {
      const video = parseVideoUrl(raw);
      if (!video) fieldErrors.videoUrl = "Paste a YouTube or Vimeo link";
      else {
        const same = existing.videoProvider === video.provider && existing.videoRef === video.ref;
        data.videoProvider = video.provider;
        data.videoRef = video.ref;
        data.videoStatus = null;
        // A YouTube link carries no length, so read it once (again when the link changes or it was missing).
        if (video.provider !== "YOUTUBE") data.durationSec = null;
        else if (!same || !existing.durationSec) data.durationSec = await youtubeLengthSeconds(video.ref);
      }
    }
  }
  if (type === "LINK") {
    const raw = String(values?.linkUrl ?? "").trim();
    if (raw === "") data.linkUrl = null;
    else {
      const url = parseWebUrl(raw);
      if (!url) fieldErrors.linkUrl = "Enter a valid web address, like https://example.com";
      else data.linkUrl = url;
    }
  }

  if (Object.keys(fieldErrors).length) {
    return { error: "Please fix the highlighted fields.", fieldErrors };
  }
  await db.lesson.update({ where: { id: lessonId }, data });
  return { ok: true };
}

// The text under "Chapter description", saved on its own.
export async function saveLessonDescription(lessonId, html) {
  const { creator } = await requireModule("courses", PATH);
  const lesson = await ownLesson(creator.id, lessonId);
  if (!lesson) return { error: "This lesson no longer exists." };
  const cleaned = cleanDescription(html);
  if (cleaned.error) return cleaned;
  await db.lesson.update({ where: { id: lesson.id }, data: { description: cleaned.value } });
  return { ok: true };
}

// ---------------------------------------------------------------- uploaded videos (Bunny)

// Step 1: make an empty video on Bunny and hand the browser what it needs to upload the file.
// The lesson now points at it (status UPLOADING); an older uploaded video is removed afterwards.
export async function startVideoUpload(lessonId, file) {
  const { creator } = await requireModule("courses", PATH);
  const lesson = await ownLesson(creator.id, lessonId);
  if (!lesson) return { error: "This lesson no longer exists." };
  if (!bunnyConfigured()) return { error: "Video upload is not set up yet." };
  const gate = await rateLimit({ key: `video-upload:${creator.id}`, max: 40, windowSeconds: 60 * 60 });
  if (!gate.ok) return { error: `Too many uploads. Please try again in ${waitText(gate.retryAfter)}.` };

  const size = Number(file?.size);
  const type = String(file?.type ?? "");
  if (!Number.isFinite(size) || size <= 0) return { error: "That file is empty." };
  if (size > MAX_VIDEO_BYTES) return { error: "Videos can be up to 4 GB." };
  if (!type.startsWith("video/")) return { error: "Please choose a video file." };

  let upload;
  try {
    upload = await createUpload(String(file?.name ?? lesson.title).replace(/\.[a-z0-9]{1,5}$/i, "") || lesson.title);
  } catch (error) {
    console.error("createUpload failed", error.message);
    return { error: "Could not start the upload. Please try again." };
  }

  await db.lesson.update({
    where: { id: lessonId },
    data: {
      type: "VIDEO",
      videoProvider: "BUNNY_STREAM",
      videoRef: upload.videoId,
      videoStatus: "UPLOADING",
      fileName: String(file?.name ?? "").slice(0, 200) || null,
      fileSize: size <= 2147483647 ? size : null,
      durationSec: null,
    },
  });
  if (lesson.videoProvider === "BUNNY_STREAM" && lesson.videoRef) await deleteVideo(lesson.videoRef);
  return { ok: true, endpoint: upload.endpoint, headers: upload.headers, videoId: upload.videoId };
}

// Step 2 (repeated): ask Bunny how far along the video is and save it.
export async function checkLessonVideo(lessonId) {
  const { creator } = await requireModule("courses", PATH);
  const lesson = await ownLesson(creator.id, lessonId);
  if (!lesson || lesson.videoProvider !== "BUNNY_STREAM" || !lesson.videoRef) return { error: "No uploaded video." };
  const status = await syncVideoStatus(lessonId, lesson.videoRef);
  return status ? { ok: true, status } : { error: "Could not check the video." };
}

// The upload itself failed or was cancelled in the browser: forget the half-made video.
export async function discardLessonVideo(lessonId) {
  const { creator } = await requireModule("courses", PATH);
  const lesson = await ownLesson(creator.id, lessonId);
  if (!lesson) return { error: "This lesson no longer exists." };
  if (lesson.videoProvider === "BUNNY_STREAM") {
    await db.lesson.update({
      where: { id: lessonId },
      data: { videoProvider: null, videoRef: null, videoStatus: null, fileName: null, fileSize: null, durationSec: null },
    });
    await deleteVideo(lesson.videoRef);
  }
  return { ok: true };
}

export async function deleteLesson(lessonId) {
  const { creator } = await requireModule("courses", PATH);
  const lesson = await ownLesson(creator.id, lessonId);
  if (!lesson) return { error: "This lesson no longer exists." };
  const attached = await attachmentPathsOf({ id: lessonId });
  const pictures = await questionImages({ id: lessonId });
  await db.lesson.delete({ where: { id: lessonId } });
  await deletePublicUrls(pictures);
  await removeStoredFiles([lesson.filePath, ...attached]);
  if (lesson.videoProvider === "BUNNY_STREAM") await deleteVideo(lesson.videoRef);
  return { ok: true };
}

// Drip tab: the course's drip type plus one entry per section.
//   sections: [{ moduleId, days, at }]  (days: "" or 0-365; at: "YYYY-MM-DDTHH:mm" in IST)
// Only the field that the chosen type uses is updated, so switching type does not lose the others.
export async function saveDrip(courseId, { dripType, sections } = {}) {
  const { creator } = await requireModule("courses", PATH);
  const course = await ownCourse(creator.id, courseId, {
    select: { id: true, modules: { select: { id: true } } },
  });
  if (!course) return { error: "This course no longer exists." };
  if (!isDripType(dripType)) return { error: "Choose how the content should unlock." };

  const valid = new Set(course.modules.map((m) => m.id));
  const updates = [db.course.update({ where: { id: courseId }, data: { dripType } })];
  const fieldErrors = {};
  for (const entry of Array.isArray(sections) ? sections : []) {
    if (!valid.has(entry?.moduleId)) continue;
    if (dripType === "ENROLMENT_DATE") {
      const days = parseDripDays(entry.days);
      if (days.error) fieldErrors[entry.moduleId] = days.error;
      else updates.push(db.module.update({ where: { id: entry.moduleId }, data: { dripAfterDays: days.value } }));
    } else if (dripType === "SPECIFIC_DATE") {
      const at = fromIstInput(entry.at);
      if (at.error) fieldErrors[entry.moduleId] = at.error;
      else updates.push(db.module.update({ where: { id: entry.moduleId }, data: { dripAt: at.value } }));
    }
  }
  if (Object.keys(fieldErrors).length) return { error: "Please fix the highlighted sections.", fieldErrors };
  await db.$transaction(updates);
  revalidatePath(PATH);
  return { ok: true };
}

// Edits a chapter's title and free-preview flag without touching its content.
export async function renameLesson(lessonId, title, isFreePreview) {
  const { creator } = await requireModule("courses", PATH);
  if (!(await ownLesson(creator.id, lessonId))) return { error: "This lesson no longer exists." };
  const t = lessonTitleSchema.safeParse(title);
  if (!t.success) return { error: firstError(t) };
  await db.lesson.update({
    where: { id: lessonId },
    data: { title: t.data, ...(typeof isFreePreview === "boolean" ? { isFreePreview } : {}) },
  });
  return { ok: true };
}

// ------------------------------------------------------------ lesson files

const fileFolder = (userId, courseId, lessonId) => `${userId}/${courseId}/${lessonId}`;

// Step 1 of an upload: checks the file details and returns a one-time signed upload token.
// The browser then uploads straight to Storage (files never pass through this server).
export async function createLessonUpload(lessonId, { kind, name, size, mime } = {}) {
  const { user, creator } = await requireModule("courses", PATH);
  const lesson = await ownLesson(creator.id, lessonId);
  if (!lesson) return { error: "This lesson no longer exists." };
  if (!isFileKind(kind)) return { error: "Unknown file type." };
  const gate = await rateLimit({ key: `file-upload:${creator.id}`, max: 120, windowSeconds: 60 * 60 });
  if (!gate.ok) return { error: `Too many uploads. Please try again in ${waitText(gate.retryAfter)}.` };
  const problem = checkLessonFile(kind, { size, mime });
  if (problem) return { error: problem };

  const folder = fileFolder(user.id, lesson.module.courseId, lessonId);
  const path = `${folder}/${randomUUID().slice(0, 8)}-${safeFileName(name)}`;
  try {
    // The browser uploads straight to R2 with this one-file URL; the file never passes through us.
    const uploadUrl = await signedUploadUrl(path, mime);
    return { ok: true, path, uploadUrl };
  } catch (e) {
    console.error("signedUploadUrl failed", e.message);
    return { error: "Could not start the upload. Please try again." };
  }
}

// Step 2: after the browser finished uploading, verify what actually landed in Storage
// (size and type come from Storage, not from the client) and attach it to the lesson.
export async function attachLessonFile(lessonId, { path, kind } = {}) {
  const { user, creator } = await requireModule("courses", PATH);
  const lesson = await ownLesson(creator.id, lessonId);
  if (!lesson) return { error: "This lesson no longer exists." };
  if (!isFileKind(kind)) return { error: "Unknown file type." };

  const folder = fileFolder(user.id, lesson.module.courseId, lessonId);
  if (typeof path !== "string" || !path.startsWith(`${folder}/`) || path.includes("..")) {
    return { error: "That upload does not belong to this lesson." };
  }
  const objectName = path.slice(folder.length + 1);

  let object;
  try {
    object = await headPrivate(path);
  } catch (e) {
    console.error("headPrivate failed", e.message);
    return { error: "Could not check the upload. Please try again." };
  }
  if (!object) return { error: "The upload did not finish. Please try again." };

  const { size, mime } = object;
  const problem = checkLessonFile(kind, { size, mime });
  if (problem) {
    await deletePrivate([path]);
    return { error: problem };
  }

  const previous = lesson.filePath;
  await db.lesson.update({
    where: { id: lessonId },
    data: {
      type: kind,
      filePath: path,
      fileName: objectName.replace(/^[0-9a-f]{8}-/, ""),
      fileSize: size,
      fileMime: mime,
    },
  });
  if (previous && previous !== path) await removeStoredFiles([previous]);
  return { ok: true };
}

export async function removeLessonFile(lessonId) {
  const { creator } = await requireModule("courses", PATH);
  const lesson = await ownLesson(creator.id, lessonId);
  if (!lesson) return { error: "This lesson no longer exists." };
  await db.lesson.update({
    where: { id: lessonId },
    data: { filePath: null, fileName: null, fileSize: null, fileMime: null },
  });
  await removeStoredFiles([lesson.filePath]);
  return { ok: true };
}

// A short-lived link so the creator can preview the file they uploaded.
export async function getLessonFileUrl(lessonId) {
  const { creator } = await requireModule("courses", PATH);
  const lesson = await ownLesson(creator.id, lessonId);
  if (!lesson?.filePath) return { error: "No file attached." };
  try {
    return { ok: true, url: await signedDownloadUrl(lesson.filePath, 60 * 60) };
  } catch {
    return { error: "Could not open the file." };
  }
}

// ------------------------------------------------------- lesson attachments

// Step 1: checks the file and returns a one-file upload link. The browser must send the returned
// contentType with the upload.
export async function createAttachmentUpload(lessonId, { name, size } = {}) {
  const { user, creator } = await requireModule("courses", PATH);
  const lesson = await ownLesson(creator.id, lessonId);
  if (!lesson) return { error: "This lesson no longer exists." };
  // Resources come after the lesson's main content.
  const content = await db.lesson.findUnique({ where: { id: lessonId }, select: { videoRef: true, linkUrl: true, filePath: true, contentHtml: true, assignment: { select: { lessonId: true } } } });
  const hasContent = Boolean(content?.videoRef || content?.linkUrl || content?.filePath || content?.contentHtml?.trim() || content?.assignment);
  if (!hasContent) return { error: "Add the chapter's content first, then upload resources." };
  const problem = checkAttachment({ name, size });
  if (problem) return { error: problem };
  const count = await db.lessonAttachment.count({ where: { lessonId } });
  if (count >= MAX_ATTACHMENTS) return { error: `A chapter can have up to ${MAX_ATTACHMENTS} resources.` };
  const gate = await rateLimit({ key: `file-upload:${creator.id}`, max: 120, windowSeconds: 60 * 60 });
  if (!gate.ok) return { error: `Too many uploads. Please try again in ${waitText(gate.retryAfter)}.` };

  const contentType = attachmentContentType(name);
  const path = `${fileFolder(user.id, lesson.module.courseId, lessonId)}/att-${randomUUID().slice(0, 8)}-${safeFileName(name)}`;
  try {
    return { ok: true, path, contentType, uploadUrl: await signedUploadUrl(path, contentType) };
  } catch (e) {
    console.error("signedUploadUrl failed", e.message);
    return { error: "Could not start the upload. Please try again." };
  }
}

// Step 2: after the browser finished, check what actually landed in R2 and attach it to the lesson.
export async function addLessonAttachment(lessonId, { path, name } = {}) {
  const { user, creator } = await requireModule("courses", PATH);
  const lesson = await ownLesson(creator.id, lessonId);
  if (!lesson) return { error: "This lesson no longer exists." };

  const folder = fileFolder(user.id, lesson.module.courseId, lessonId);
  if (typeof path !== "string" || !path.startsWith(`${folder}/att-`) || path.includes("..")) {
    return { error: "That upload does not belong to this lesson." };
  }
  let object;
  try {
    object = await headPrivate(path);
  } catch (e) {
    console.error("headPrivate failed", e.message);
    return { error: "Could not check the upload. Please try again." };
  }
  if (!object) return { error: "The upload did not finish. Please try again." };

  const shown = displayName(name);
  const problem = checkAttachment({ name: shown, size: object.size });
  const count = await db.lessonAttachment.count({ where: { lessonId } });
  if (problem || count >= MAX_ATTACHMENTS) {
    await deletePrivate([path]);
    return { error: problem ?? `A chapter can have up to ${MAX_ATTACHMENTS} resources.` };
  }
  await db.lessonAttachment.create({
    data: { lessonId, name: shown, filePath: path, fileSize: object.size, fileMime: attachmentContentType(shown), position: count },
  });
  revalidatePath(PATH);
  return { ok: true };
}

export async function removeLessonAttachment(attachmentId) {
  const { creator } = await requireModule("courses", PATH);
  const attachment = await db.lessonAttachment.findFirst({
    where: { id: String(attachmentId ?? ""), lesson: { module: { course: { creatorId: creator.id } } } },
    select: { id: true, filePath: true },
  });
  if (!attachment) return { error: "This resource no longer exists." };
  await db.lessonAttachment.delete({ where: { id: attachment.id } });
  await removeStoredFiles([attachment.filePath]);
  return { ok: true };
}

// Images pasted into lesson text go to the public image bucket (2 MB, JPG/PNG/WebP).
export async function uploadLessonImage(formData) {
  const { user } = await requireModule("courses", PATH);
  const gate = await rateLimit({ key: `image-upload:${user.id}`, max: 120, windowSeconds: 60 * 60 });
  if (!gate.ok) return { error: `Too many uploads. Please try again in ${waitText(gate.retryAfter)}.` };
  const image = await readImage(formData.get("image"));
  if (image.error) return { error: image.error };
  if (image.empty) return { error: "Choose an image to upload." };
  try {
    const url = await uploadPublicImage(user.id, image, "lesson-image");
    return { ok: true, url };
  } catch (e) {
    console.error("uploadLessonImage failed", e);
    return { error: "Could not upload the image. Please try again." };
  }
}
