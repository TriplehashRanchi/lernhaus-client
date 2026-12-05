"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireModule } from "@/lib/auth";
import { DEFAULT_DESIGN, MAX_SIGNATURES, isDesign, templateSchema } from "@/lib/certificate-text";
import { backfillCertificates } from "@/lib/certificates";
import { readImage, uploadPublicImage } from "@/lib/storage";
import { rateLimit, waitText } from "@/lib/rate-limit";

const PATH = "/dashboard/certificates";

// Creates or updates the certificate for one course.
//   formData: courseId, design, title, body, uniqueId ("1"), logo (file), removeLogo ("1"),
//             signatures (JSON [{ imageUrl, label }] as they are now),
//             signatureFile0, signatureFile1 (new images for those slots)
export async function saveCertificateTemplate(formData) {
  const { creator, user } = await requireModule("certificates", PATH);
  const fieldErrors = {};

  const courseId = String(formData.get("courseId") ?? "");
  const course = await db.course.findFirst({ where: { id: courseId, creatorId: creator.id }, select: { id: true, certificateTemplate: { select: { id: true, logoUrl: true } } } });
  if (!course) fieldErrors.courseId = "Choose one of your courses";

  const parsed = templateSchema.safeParse({ title: formData.get("title") ?? "", body: formData.get("body") ?? "" });
  if (!parsed.success) {
    for (const issue of parsed.error.issues) fieldErrors[issue.path[0]] = issue.message;
  }

  let signatures = [];
  try {
    const raw = JSON.parse(String(formData.get("signatures") ?? "[]"));
    signatures = (Array.isArray(raw) ? raw : []).slice(0, MAX_SIGNATURES).map((s) => ({
      imageUrl: typeof s?.imageUrl === "string" && /^https:\/\//.test(s.imageUrl) ? s.imageUrl : null,
      label: String(s?.label ?? "").trim().slice(0, 60),
    }));
  } catch {
    signatures = [];
  }

  const logo = await readImage(formData.get("logo"));
  if (logo.error) fieldErrors.logo = logo.error;
  const sigImages = [];
  for (let i = 0; i < signatures.length; i++) {
    const img = await readImage(formData.get(`signatureFile${i}`));
    if (img.error) fieldErrors.signatures = img.error;
    sigImages.push(img);
  }
  if (Object.keys(fieldErrors).length) return { error: "Please fix the highlighted fields.", fieldErrors };

  const limited = await rateLimit({ key: `cert-save:${creator.id}`, max: 60, windowSeconds: 3600 });
  if (!limited.ok) return { error: `Too many changes. Try again in ${waitText(limited.retryAfter)}.` };

  try {
    let logoUrl = course.certificateTemplate?.logoUrl ?? null;
    if (!logo.empty) logoUrl = await uploadPublicImage(user.id, logo, "certificate-logo");
    else if (formData.get("removeLogo") === "1") logoUrl = null;
    for (let i = 0; i < signatures.length; i++) {
      if (!sigImages[i].empty) signatures[i].imageUrl = await uploadPublicImage(user.id, sigImages[i], "certificate-signature");
    }
    const design = isDesign(String(formData.get("design") ?? "")) ? String(formData.get("design")) : DEFAULT_DESIGN;
    const data = { title: parsed.data.title, body: parsed.data.body, design, uniqueId: formData.get("uniqueId") === "1", logoUrl, signatures };
    await db.certificateTemplate.upsert({
      where: { courseId: course.id },
      create: { ...data, courseId: course.id, creatorId: creator.id },
      update: data,
    });
  } catch {
    return { error: "Could not save the certificate. Please try again." };
  }
  // Students who had already finished the course before this certificate existed get theirs now.
  await backfillCertificates(course.id);
  revalidatePath(PATH);
  return { ok: true };
}

// Stops or resumes giving this certificate. Certificates already given stay valid.
export async function setCertificateActive(templateId, active) {
  const { creator } = await requireModule("certificates", PATH);
  const done = await db.certificateTemplate.updateMany({ where: { id: String(templateId ?? ""), creatorId: creator.id }, data: { active: Boolean(active) } });
  if (done.count === 0) return { error: "This certificate no longer exists." };
  revalidatePath(PATH);
  return { ok: true };
}

// Deletes the design. Certificates students already earned are kept.
export async function deleteCertificateTemplate(templateId) {
  const { creator } = await requireModule("certificates", PATH);
  const done = await db.certificateTemplate.deleteMany({ where: { id: String(templateId ?? ""), creatorId: creator.id } });
  if (done.count === 0) return { error: "This certificate no longer exists." };
  revalidatePath(PATH);
  return { ok: true };
}
