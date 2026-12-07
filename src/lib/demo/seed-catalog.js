import { cleanQuestions } from "@/lib/assignment-meta";
import { db } from "@/lib/db";
import { isDesign, templateSchema } from "@/lib/certificate-text";
import { couponCodeSchema } from "@/lib/coupons";
import { isDripType } from "@/lib/drip";
import { textToHtml } from "@/lib/qna";
import { cleanSocialLinks } from "@/lib/storefront";
import { cleanSections } from "@/lib/storefront-sections";
import { sampleVideo } from "@/lib/demo/media";
import { DAY, ago, later, lessonTextHtml, makeId, mustFind, privateFile, publicPicture } from "./seed-tools.js";

// The demo school's shop window: its profile, courses with their lessons, offers, coupons, certificate designs and
// storefront rows, all from content.js.

export const LESSON_TYPES = ["VIDEO", "TEXT", "LINK", "AUDIO", "IMAGE", "PDF", "ASSIGNMENT"];
const PLACEHOLDER = {
  VIDEO: "video",
  AUDIO: "audio recording",
  IMAGE: "picture",
  PDF: "PDF",
};

const html = (text) => (text ? textToHtml(text) || null : null);

// The creator's profile fields from content.school (the slug is set when the creator is made).
export function schoolProfile(school) {
  const { links, errors } = cleanSocialLinks(school.socialLinks ?? {});
  const bad = Object.keys(errors);
  if (bad.length) throw new Error(`content.js: the school's ${bad.join(", ")} link is not valid`);
  return {
    displayName: school.displayName,
    bio: school.bio ?? null,
    tagline: school.tagline ?? null,
    socialLinks: links,
    avatarUrl: publicPicture(school.avatar),
    coverUrl: publicPicture(school.cover),
  };
}

// A lesson as the course editor would have saved it. A lesson whose sample has not been uploaded yet becomes a text
// lesson with a short note, so the demo works before any media exists.
function lessonRow(lesson, { moduleId, position }) {
  if (!LESSON_TYPES.includes(lesson.type)) throw new Error(`content.js: lesson "${lesson.title}" has an unknown type "${lesson.type}"`);
  const row = { id: makeId(), moduleId, title: lesson.title, position, isFreePreview: Boolean(lesson.freePreview), description: html(lesson.description) };
  const placeholder = () => ({
    ...row,
    type: "TEXT",
    contentHtml: `<p><em>Sample ${PLACEHOLDER[lesson.type]} coming soon.</em> In your own school, the ${PLACEHOLDER[lesson.type]} you upload appears here.</p>`,
  });

  if (lesson.type === "TEXT") return { ...row, type: "TEXT", contentHtml: lessonTextHtml(lesson.text) };
  if (lesson.type === "ASSIGNMENT") return { ...row, type: "ASSIGNMENT" };
  if (lesson.type === "LINK") return { ...row, type: "LINK", linkUrl: lesson.url ?? null };
  if (lesson.type === "VIDEO") {
    const video = lesson.media ? sampleVideo(lesson.media) : null;
    if (!video) return placeholder();
    return { ...row, type: "VIDEO", videoProvider: "BUNNY_STREAM", videoRef: video.id, videoStatus: "READY", durationSec: video.durationSec || null };
  }
  const file = privateFile(lesson.media, lesson.type);
  if (!file) return placeholder();
  return { ...row, type: lesson.type, filePath: file.key, fileName: file.name, fileSize: file.size, fileMime: file.mime };
}

async function seedCourses({ creatorId, content, createdAt }) {
  const courses = [];
  const shapes = [];
  const modules = [];
  const lessons = [];
  const attachments = [];
  const assignments = [];
  for (const c of content.courses) {
    if (!isDripType(c.dripType)) throw new Error(`content.js: course "${c.slug}" has an unknown dripType "${c.dripType}"`);
    if (!["PUBLISHED", "DRAFT"].includes(c.status)) throw new Error(`content.js: course "${c.slug}" must be PUBLISHED or DRAFT`);
    const course = {
      id: makeId(),
      creatorId,
      slug: c.slug,
      title: c.title,
      subtitle: c.subtitle ?? null,
      description: html(c.description),
      thumbnail: publicPicture(c.thumbnail),
      durationMin: c.durationMin ?? null,
      dripType: c.dripType,
      status: c.status,
      createdAt,
      updatedAt: createdAt,
    };
    courses.push(course);
    const shape = { ...course, sections: [], lessonIds: [], lessonTitles: [] };
    c.sections.forEach((s, position) => {
      const moduleRow = {
        id: makeId(),
        courseId: course.id,
        title: s.title,
        position,
        dripAfterDays: c.dripType === "ENROLMENT_DATE" ? (s.opensAfterDays ?? null) : null,
        dripAt: null,
      };
      modules.push(moduleRow);
      const section = { dripAfterDays: moduleRow.dripAfterDays, dripAt: null, lessonIds: [] };
      s.lessons.forEach((l, index) => {
        const lesson = lessonRow(l, { moduleId: moduleRow.id, position: index });
        lessons.push(lesson);
        if (l.type === "ASSIGNMENT") {
          const { description = "", passPercent = 75, questions } = l.assignment;
          assignments.push({ lessonId: lesson.id, description, passPercent, published: true, questions: cleanQuestions(questions), updatedAt: createdAt });
        }
        section.lessonIds.push(lesson.id);
        shape.lessonIds.push(lesson.id);
        shape.lessonTitles.push(l.title);
        (l.attachments ?? []).forEach((name, i) => {
          const file = privateFile(name);
          if (file) attachments.push({ lessonId: lesson.id, name: file.name, filePath: file.key, fileSize: file.size, fileMime: file.mime, position: i, createdAt });
        });
      });
      shape.sections.push(section);
    });
    shapes.push(shape);
  }
  await db.course.createMany({ data: courses });
  await db.module.createMany({ data: modules });
  await db.lesson.createMany({ data: lessons });
  if (assignments.length) await db.assignment.createMany({ data: assignments });
  if (attachments.length) await db.lessonAttachment.createMany({ data: attachments });
  return shapes;
}

async function seedOffers({ creatorId, content, courses, createdAt }) {
  const bySlug = new Map(courses.map((c) => [c.slug, c]));
  const offers = content.offers.map((o, position) => {
    const free = o.type === "FREE";
    if (!free && o.type !== "ONE_TIME") throw new Error(`content.js: offer "${o.slug}" must be ONE_TIME or FREE`);
    const priceInr = free ? 0 : Math.round(Number(o.price) * 100);
    if (!free && !(priceInr >= 100)) throw new Error(`content.js: offer "${o.slug}" needs a price of at least 1 rupee`);
    return {
      id: makeId(),
      creatorId,
      slug: o.slug,
      title: o.title,
      description: html(o.description),
      coverUrl: publicPicture(o.cover),
      type: o.type,
      priceInr,
      compareAtPriceInr: o.compareAtPrice ? Math.round(o.compareAtPrice * 100) : null,
      successMessage: o.successMessage ?? null,
      status: "PUBLISHED",
      affiliatePercent: free ? null : (o.affiliatePercent ?? null),
      showOnStorefront: true,
      storefrontPosition: position,
      createdAt,
      updatedAt: createdAt,
      courseIds: o.courses.map((slug) => mustFind(bySlug, slug, "course").id),
    };
  });
  await db.offer.createMany({ data: offers.map(({ courseIds, ...row }) => row) });
  await db.offerItem.createMany({ data: offers.flatMap((o) => o.courseIds.map((courseId, position) => ({ offerId: o.id, courseId, position }))) });
  return offers;
}

async function seedCoupons({ creatorId, content, offers, now, createdAt }) {
  const bySlug = new Map(offers.map((o) => [o.slug, o]));
  const coupons = content.coupons.map((c) => {
    const code = couponCodeSchema.safeParse(c.code);
    if (!code.success) throw new Error(`content.js: coupon code "${c.code}" is not valid`);
    const percent = c.percentOff != null;
    const allOffers = c.offers === "all";
    return {
      id: makeId(),
      creatorId,
      code: code.data,
      type: percent ? "PERCENT" : "FLAT",
      percentOff: percent ? c.percentOff : null,
      amountOffInr: percent ? null : Math.round(Number(c.amountOff) * 100),
      allOffers,
      maxUses: c.maxUses ?? null,
      usedCount: 0, // counted as the sample sales use it
      expiresAt: c.expiresInDays ? later(now, c.expiresInDays * DAY) : null,
      active: true,
      createdAt,
      updatedAt: createdAt,
      uses: c.uses ?? 0,
      offerIds: allOffers ? null : c.offers.map((slug) => mustFind(bySlug, slug, "offer").id),
    };
  });
  await db.coupon.createMany({ data: coupons.map(({ uses, offerIds, ...row }) => row) });
  const links = coupons.flatMap((c) => (c.offerIds ?? []).map((offerId) => ({ couponId: c.id, offerId })));
  if (links.length) await db.couponOffer.createMany({ data: links });
  return coupons;
}

async function seedCertificateTemplates({ creatorId, content, courses, createdAt }) {
  const bySlug = new Map(courses.map((c) => [c.slug, c]));
  const templates = content.certificates.map((t) => {
    const course = mustFind(bySlug, t.course, "course");
    const text = templateSchema.safeParse({ title: t.title, body: t.body });
    if (!text.success) throw new Error(`content.js: the certificate for "${t.course}": ${text.error.issues[0].message}`);
    if (!isDesign(t.design)) throw new Error(`content.js: the certificate for "${t.course}" has an unknown design "${t.design}"`);
    return { id: makeId(), creatorId, courseId: course.id, ...text.data, design: t.design, signatures: [], uniqueId: true, active: true, createdAt, updatedAt: createdAt };
  });
  if (templates.length) await db.certificateTemplate.createMany({ data: templates });
  return new Map(templates.map((t) => [t.courseId, t]));
}

async function seedStorefront({ creatorId, content, offers }) {
  const bySlug = new Map(offers.map((o) => [o.slug, o]));
  const input = content.storefront.sections.map((s) => ({ ...s, offerIds: (s.offers ?? []).map((slug) => mustFind(bySlug, slug, "offer").id) }));
  const { sections, error } = cleanSections(input, offers.map((o) => o.id));
  if (error) throw new Error(`content.js: storefront: ${error}`);
  const rows = sections.map((s, position) => ({ id: makeId(), creatorId, kind: s.kind, title: s.title, position, visible: s.visible, layout: s.layout, offerIds: s.offerIds }));
  await db.storefrontSection.createMany({ data: rows.map(({ offerIds, ...row }) => row) });
  const items = rows.flatMap((s) => s.offerIds.map((offerId, position) => ({ sectionId: s.id, offerId, position })));
  if (items.length) await db.storefrontSectionItem.createMany({ data: items });
}

// Writes the catalog and returns what the rest of the seed needs: courses (with their sections and lesson ids in
// order), offers (with their course ids), coupons and the certificate template of each course.
export async function seedCatalog({ creatorId, content, now }) {
  const createdAt = ago(now, (content.sales.overDays + 14) * DAY);
  await db.creator.update({ where: { id: creatorId }, data: schoolProfile(content.school) });
  const courses = await seedCourses({ creatorId, content, createdAt });
  const offers = await seedOffers({ creatorId, content, courses, createdAt });
  const coupons = await seedCoupons({ creatorId, content, offers, now, createdAt });
  const templates = await seedCertificateTemplates({ creatorId, content, courses, createdAt });
  await seedStorefront({ creatorId, content, offers });
  return { courses, offers, coupons, templates };
}
