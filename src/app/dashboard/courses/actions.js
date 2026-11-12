"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireCreator } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { slugify } from "@/lib/slug";
import { readImage, uploadPublicImage } from "@/lib/storage";
import { sanitizeRichText } from "@/lib/rich-text";
import { parseVideoUrl, parseWebUrl } from "@/lib/video";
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
    select: { id: true, moduleId: true, module: { select: { courseId: true } } },
  });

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
  const { creator } = await requireCreator(PATH);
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
  const { user, creator } = await requireCreator(PATH);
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
      coverUrl = await uploadPublicImage(await createClient(), user.id, image, "course-cover");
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
  const { creator } = await requireCreator(PATH);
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
  const { creator } = await requireCreator(PATH);
  const course = await ownCourse(creator.id, id, {
    include: { _count: { select: { enrollments: true } } },
  });
  if (!course) return { error: "This course no longer exists." };
  if (course.status !== "DRAFT" || course._count.enrollments > 0) {
    return { error: "Only drafts with no students can be deleted. Archive this course instead." };
  }
  await db.course.delete({ where: { id } });
  revalidatePath(PATH);
  return { ok: true };
}

// ------------------------------------------------------------- curriculum

async function swapInOrder(items, id, delta, update) {
  const index = items.findIndex((i) => i.id === id);
  const target = index + delta;
  if (index < 0 || target < 0 || target >= items.length) return false;
  const next = [...items];
  [next[index], next[target]] = [next[target], next[index]];
  await db.$transaction(next.map((item, position) => update(item.id, position)));
  return true;
}

export async function addSection(courseId, title) {
  const { creator } = await requireCreator(PATH);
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
  const { creator } = await requireCreator(PATH);
  if (!(await ownModule(creator.id, moduleId))) return { error: "This section no longer exists." };
  const t = sectionTitleSchema.safeParse(title);
  if (!t.success) return { error: firstError(t) };
  await db.module.update({ where: { id: moduleId }, data: { title: t.data } });
  return { ok: true };
}

export async function deleteSection(moduleId) {
  const { creator } = await requireCreator(PATH);
  if (!(await ownModule(creator.id, moduleId))) return { error: "This section no longer exists." };
  await db.module.delete({ where: { id: moduleId } });
  return { ok: true };
}

export async function moveSection(moduleId, delta) {
  const { creator } = await requireCreator(PATH);
  const mod = await ownModule(creator.id, moduleId);
  if (!mod) return { error: "This section no longer exists." };
  const siblings = await db.module.findMany({
    where: { courseId: mod.courseId },
    orderBy: { position: "asc" },
    select: { id: true },
  });
  await swapInOrder(siblings, moduleId, delta < 0 ? -1 : 1, (id, position) =>
    db.module.update({ where: { id }, data: { position } })
  );
  return { ok: true };
}

export async function addLesson(moduleId, title) {
  const { creator } = await requireCreator(PATH);
  if (!(await ownModule(creator.id, moduleId))) return { error: "This section no longer exists." };
  const t = lessonTitleSchema.safeParse(title);
  if (!t.success) return { error: firstError(t) };
  const last = await db.lesson.aggregate({ where: { moduleId }, _max: { position: true } });
  const created = await db.lesson.create({
    data: { moduleId, title: t.data, type: "VIDEO", position: (last._max.position ?? -1) + 1 },
    select: { id: true },
  });
  return { ok: true, id: created.id };
}

// One lesson at a time: title, type, content for that type, free preview and notes.
export async function saveLesson(lessonId, values) {
  const { creator } = await requireCreator(PATH);
  if (!(await ownLesson(creator.id, lessonId))) return { error: "This lesson no longer exists." };

  const fieldErrors = {};
  const title = lessonTitleSchema.safeParse(values?.title);
  if (!title.success) fieldErrors.title = firstError(title);

  const type = ["VIDEO", "TEXT", "LINK"].includes(values?.type) ? values.type : "VIDEO";

  const contentMd = String(values?.contentMd ?? "");
  if (contentMd.length > LESSON_TEXT_MAX) fieldErrors.contentMd = "The text is too long";

  const data = {
    title: title.success ? title.data : undefined,
    type,
    contentMd: contentMd.trim() ? contentMd : null,
    isFreePreview: Boolean(values?.isFreePreview),
  };

  if (type === "VIDEO") {
    const raw = String(values?.videoUrl ?? "").trim();
    if (raw === "") {
      data.videoProvider = null;
      data.videoRef = null;
    } else {
      const video = parseVideoUrl(raw);
      if (!video) fieldErrors.videoUrl = "Paste a YouTube or Vimeo link";
      else {
        data.videoProvider = video.provider;
        data.videoRef = video.ref;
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

export async function deleteLesson(lessonId) {
  const { creator } = await requireCreator(PATH);
  if (!(await ownLesson(creator.id, lessonId))) return { error: "This lesson no longer exists." };
  await db.lesson.delete({ where: { id: lessonId } });
  return { ok: true };
}

export async function moveLesson(lessonId, delta) {
  const { creator } = await requireCreator(PATH);
  const lesson = await ownLesson(creator.id, lessonId);
  if (!lesson) return { error: "This lesson no longer exists." };
  const siblings = await db.lesson.findMany({
    where: { moduleId: lesson.moduleId },
    orderBy: { position: "asc" },
    select: { id: true },
  });
  await swapInOrder(siblings, lessonId, delta < 0 ? -1 : 1, (id, position) =>
    db.lesson.update({ where: { id }, data: { position } })
  );
  return { ok: true };
}

// Drip tab: entries are [{ lessonId, days }] where days is "" (immediately) or 0-365.
export async function saveDrip(courseId, entries) {
  const { creator } = await requireCreator(PATH);
  const course = await ownCourse(creator.id, courseId, {
    select: { id: true, modules: { select: { lessons: { select: { id: true } } } } },
  });
  if (!course) return { error: "This course no longer exists." };
  const valid = new Set(course.modules.flatMap((m) => m.lessons.map((l) => l.id)));
  const updates = [];
  const fieldErrors = {};
  for (const e of Array.isArray(entries) ? entries : []) {
    if (!valid.has(e?.lessonId)) continue;
    const raw = String(e.days ?? "").trim();
    let days = null;
    if (raw !== "") {
      if (!/^\d{1,3}$/.test(raw) || parseInt(raw, 10) > 365) {
        fieldErrors[e.lessonId] = "Use a whole number from 0 to 365";
        continue;
      }
      days = parseInt(raw, 10);
    }
    updates.push(db.lesson.update({ where: { id: e.lessonId }, data: { dripAfterDays: days } }));
  }
  if (Object.keys(fieldErrors).length) return { error: "Please fix the highlighted lessons.", fieldErrors };
  await db.$transaction(updates);
  return { ok: true };
}
