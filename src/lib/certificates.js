import { randomInt } from "node:crypto";
import { db } from "@/lib/db";

// Certificates. A creator sets up one certificate per course; a student gets it the moment every
// lesson is done. The wording is copied onto the certificate when it is issued.

export { DEFAULT_BODY, DEFAULT_TITLE, MAX_SIGNATURES, templateSchema, titleLines } from "@/lib/certificate-text";

// No 0/O/1/I so an ID can be read out loud.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const part = () => Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
export const newCertificateCode = () => `CP-${part()}-${part()}`;
export const normalizeCertificateCode = (code) => String(code ?? "").trim().toUpperCase();

// Fallback when a student has no name saved: the part of the email before the @.
export function studentDisplayName(user) {
  const name = String(user?.name ?? "").trim();
  if (name) return name;
  const local = String(user?.email ?? "").split("@")[0].replace(/[._-]+/g, " ").trim();
  return local ? local.replace(/\b\w/g, (c) => c.toUpperCase()) : "Student";
}

// Issues the certificate when the student has finished every lesson and the creator has one set
// up for the course. Safe to call again and again: one certificate per student per course.
export async function issueCertificateIfComplete(userId, courseId) {
  const template = await db.certificateTemplate.findUnique({ where: { courseId } });
  if (!template || !template.active) return null;

  const existing = await db.certificate.findUnique({ where: { userId_courseId: { userId, courseId } } });
  if (existing) return existing;

  const [course, user, total, done] = await Promise.all([
    db.course.findUnique({ where: { id: courseId }, select: { title: true, creator: { select: { displayName: true } } } }),
    db.user.findUnique({ where: { id: userId }, select: { name: true, email: true } }),
    db.lesson.count({ where: { module: { courseId } } }),
    db.lessonProgress.count({ where: { userId, lesson: { module: { courseId } } } }),
  ]);
  if (!course || !user || total === 0 || done < total) return null;

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await db.certificate.create({
        data: {
          code: newCertificateCode(),
          userId,
          courseId,
          studentName: studentDisplayName(user),
          courseTitle: course.title,
          creatorName: course.creator.displayName,
          title: template.title,
          body: template.body,
          design: template.design,
          logoUrl: template.logoUrl,
          signatures: template.signatures,
          showId: template.uniqueId,
        },
      });
    } catch (error) {
      if (error?.code !== "P2002") throw error;
      // Either the student already has one (two lessons finished at once) or the ID collided.
      const again = await db.certificate.findUnique({ where: { userId_courseId: { userId, courseId } } });
      if (again) return again;
    }
  }
  return null;
}

// A refund takes the certificate back. Called inside the refund transaction.
export async function revokeCertificates(tx, userId, courseId) {
  await tx.certificate.updateMany({ where: { userId, courseId, revokedAt: null }, data: { revokedAt: new Date() } });
}

// Gives a certificate to every enrolled student who had already finished the course.
export async function backfillCertificates(courseId) {
  const total = await db.lesson.count({ where: { module: { courseId } } });
  if (total === 0) return 0;
  const finished = await db.lessonProgress.groupBy({
    by: ["userId"],
    where: { lesson: { module: { courseId } }, user: { enrollments: { some: { courseId } } } },
    _count: { _all: true },
  });
  let issued = 0;
  for (const row of finished) {
    if (row._count._all < total) continue;
    if (await issueCertificateIfComplete(row.userId, courseId)) issued++;
  }
  return issued;
}
