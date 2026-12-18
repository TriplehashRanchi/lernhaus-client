"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireModule } from "@/lib/auth";
import { rupeesToPaise } from "@/lib/money";
import { slugify } from "@/lib/slug";
import { readImage, uploadPublicImage } from "@/lib/storage";
import { sanitizeRichText } from "@/lib/rich-text";
import { offerSchema, publishBlockers } from "@/lib/offers";

function fieldErrorsFrom(error) {
  const out = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

// "499" -> 49900, "" -> null, junk -> NaN (rejected by the schema).
function paise(value) {
  const s = String(value ?? "").trim();
  if (s === "") return null;
  return rupeesToPaise(s) ?? Number.NaN;
}

async function uniqueSlug(creatorId, base) {
  const root = slugify(base) || "offer";
  const padded = root.length < 3 ? `${root}-offer` : root;
  for (let i = 0; i < 20; i++) {
    const candidate = i === 0 ? padded : `${padded.slice(0, 24)}-${i + 1}`;
    const taken = await db.offer.findUnique({
      where: { creatorId_slug: { creatorId, slug: candidate } },
      select: { id: true },
    });
    if (!taken) return candidate;
  }
  return `${padded.slice(0, 20)}-${Date.now().toString(36)}`;
}

// A JSON list from the form; anything else reads as an empty list.
function parseJson(v) {
  try {
    const parsed = JSON.parse(String(v ?? "[]"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// Creates (id is empty) or updates an offer. Returns { ok, id } or { error, fieldErrors }.
export async function saveOffer(id, formData) {
  const { user, creator } = await requireModule("offers", "/dashboard/offers");

  let courseIds = [];
  try {
    const parsed = JSON.parse(String(formData.get("courseIds") ?? "[]"));
    if (Array.isArray(parsed)) courseIds = parsed.filter((v) => typeof v === "string");
  } catch {
    return { error: "Could not read the course list. Please refresh and try again." };
  }

  const type = formData.get("type") === "FREE" ? "FREE" : "ONE_TIME";
  const slugAuto = formData.get("slugAuto") === "1";
  const titleRaw = String(formData.get("title") ?? "");
  const slugRaw = slugAuto && !id ? await uniqueSlug(creator.id, titleRaw) : String(formData.get("slug") ?? "");

  // The offer being edited: its current link may be kept even if it is now a reserved name.
  const existing = id ? await db.offer.findFirst({ where: { id, creatorId: creator.id }, select: { id: true, slug: true } }) : null;
  const result = offerSchema(existing?.slug).safeParse({
    title: titleRaw,
    description: sanitizeRichText(formData.get("description")),
    type,
    priceInr: type === "FREE" ? 0 : paise(formData.get("price")) ?? 0,
    compareAtPriceInr: type === "FREE" ? null : paise(formData.get("compareAtPrice")),
    slug: slugRaw,
    successMessage: String(formData.get("successMessage") ?? ""),
    courseIds,
    redirectUrl: String(formData.get("redirectUrl") ?? ""),
    buttonText: String(formData.get("buttonText") ?? ""),
    buttonUrl: String(formData.get("buttonUrl") ?? ""),
    buttonHidden: formData.get("buttonHidden") === "1",
    redirectDelaySec: Math.round(Number(formData.get("redirectDelay") ?? 0)) || 0,
    customFields: parseJson(formData.get("customFields")),
    customScript: String(formData.get("customScript") ?? ""),
  });
  if (!result.success) {
    return { error: "Please fix the highlighted fields.", fieldErrors: fieldErrorsFrom(result.error) };
  }
  const data = result.data;

  // Only courses that belong to this creator can be attached.
  const courses = data.courseIds.length
    ? await db.course.findMany({
        where: { id: { in: data.courseIds }, creatorId: creator.id, status: { not: "ARCHIVED" } },
        select: { id: true },
      })
    : [];
  const validIds = new Set(courses.map((c) => c.id));
  const orderedCourseIds = data.courseIds.filter((cid) => validIds.has(cid));

  // Cover image: new upload, removal, or keep what is stored.
  let coverUrl;
  const image = await readImage(formData.get("cover"));
  if (image.error) return { error: image.error, fieldErrors: { cover: image.error } };
  try {
    if (!image.empty) {
      coverUrl = await uploadPublicImage(user.id, image, "offer-cover");
    } else if (formData.get("removeCover") === "1") {
      coverUrl = null;
    }
  } catch {
    return { error: "Could not upload the cover image. Please try again.", fieldErrors: { cover: "Upload failed" } };
  }

  const fields = {
    title: data.title,
    description: data.description,
    type: data.type,
    priceInr: data.priceInr,
    compareAtPriceInr: data.compareAtPriceInr,
    slug: data.slug,
    successMessage: data.successMessage || null,
    redirectUrl: data.redirectUrl,
    buttonText: data.buttonText || null,
    buttonUrl: data.buttonUrl,
    buttonHidden: data.buttonHidden,
    redirectDelaySec: data.redirectDelaySec,
    customFields: data.customFields,
    customScript: data.customScript || null,
    ...(coverUrl !== undefined ? { coverUrl } : {}),
  };
  const items = orderedCourseIds.map((courseId, position) => ({ courseId, position }));

  try {
    if (!id) {
      const created = await db.offer.create({
        data: { ...fields, creatorId: creator.id, items: { create: items } },
        select: { id: true },
      });
      revalidatePath("/dashboard/offers");
      return { ok: true, id: created.id };
    }

    if (!existing) return { error: "This offer no longer exists." };

    // Every course must stay linked to at least one offer (docs/MVP.md section 4.4).
    const current = await db.offerItem.findMany({
      where: { offerId: id },
      select: { courseId: true, course: { select: { title: true } } },
    });
    const removed = current.filter((c) => !orderedCourseIds.includes(c.courseId));
    for (const r of removed) {
      const others = await db.offerItem.count({ where: { courseId: r.courseId, offerId: { not: id } } });
      if (others === 0) {
        const message = `"${r.course.title}" must stay linked to at least one offer. Link it to another offer before removing it here.`;
        return { error: message, fieldErrors: { courseIds: message } };
      }
    }

    await db.$transaction([
      db.offer.update({ where: { id }, data: fields }),
      db.offerItem.deleteMany({ where: { offerId: id } }),
      db.offerItem.createMany({ data: items.map((i) => ({ ...i, offerId: id })) }),
    ]);
    revalidatePath("/dashboard/offers");
    return { ok: true, id };
  } catch (e) {
    if (e?.code === "P2002") {
      return { error: "That link is already used by another offer.", fieldErrors: { slug: "Already in use. Try another." } };
    }
    console.error("saveOffer failed", e);
    return { error: "Something went wrong while saving. Please try again." };
  }
}

// Publish, unpublish (back to draft), archive or restore.
export async function setOfferStatus(id, status) {
  const { creator } = await requireModule("offers", "/dashboard/offers");
  if (!["DRAFT", "PUBLISHED", "ARCHIVED"].includes(status)) return { error: "Unknown status." };

  const offer = await db.offer.findFirst({
    where: { id, creatorId: creator.id },
    include: { items: { include: { course: { select: { status: true } } } } },
  });
  if (!offer) return { error: "This offer no longer exists." };

  if (status === "PUBLISHED") {
    const blockers = publishBlockers(offer);
    if (blockers.length) return { error: "This offer is not ready to publish yet.", blockers };
  }
  await db.offer.update({ where: { id }, data: { status } });
  revalidatePath("/dashboard/offers");
  return { ok: true, status };
}

// Only drafts that never had an order can be deleted; everything else is archived.
export async function deleteOffer(id) {
  const { creator } = await requireModule("offers", "/dashboard/offers");
  const offer = await db.offer.findFirst({
    where: { id, creatorId: creator.id },
    include: { _count: { select: { orders: true } } },
  });
  if (!offer) return { error: "This offer no longer exists." };
  if (offer.status !== "DRAFT" || offer._count.orders > 0) {
    return { error: "Only drafts with no orders can be deleted. Archive this offer instead." };
  }
  await db.offer.delete({ where: { id } });
  revalidatePath("/dashboard/offers");
  return { ok: true };
}
