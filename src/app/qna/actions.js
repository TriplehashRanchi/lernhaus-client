"use server";

import { mySchool, requireUser } from "@/lib/auth";
import { hasModule } from "@/lib/team";
import { db } from "@/lib/db";
import { addReply, askQuestion, checkQuestion, checkReply, courseQuestions, getQuestion, listQuestions, removeQuestion, removeReply, textToHtml } from "@/lib/qna";
import { rateLimit, waitText } from "@/lib/rate-limit";
import { deletePublicUrls } from "@/lib/r2";
import { readImage, uploadPublicImage } from "@/lib/storage";

// Used by the student's lesson page and by the creator's course editor. lib/qna.js decides who may
// do what; every action starts by finding out who is signed in.

const signedIn = () => requireUser("/learn");

export async function loadQuestions(lessonId, page) {
  const user = await signedIn();
  return listQuestions({ userId: user.id, lessonId, page });
}

export async function openQuestion(questionId) {
  const user = await signedIn();
  return getQuestion({ userId: user.id, questionId });
}

export async function loadCourseQuestions(courseId, { filter, page } = {}) {
  const user = await signedIn();
  const school = await mySchool(user.id, user.email);
  if (!school || !hasModule(school.member, "courses")) return { error: "This course no longer exists." };
  return courseQuestions({ creatorId: school.creator.id, courseId, filter, page });
}

// Checks, then uploads the picture, then saves. A picture that ends up unused is deleted again.
async function withPicture(userId, formData, check, save) {
  const image = await readImage(formData.get("image"));
  if (image.error) return { error: image.error };
  const checked = await check(!image.empty);
  if (!checked.ok) return checked;
  const gate = await rateLimit({ key: `qna:${userId}`, max: 30, windowSeconds: 60 * 60 });
  if (!gate.ok) return { error: `Too many posts. Try again in ${waitText(gate.retryAfter)}.` };
  let imageUrl = null;
  if (!image.empty) {
    try {
      imageUrl = await uploadPublicImage(userId, image, "question");
    } catch {
      return { error: "Could not upload the picture. Please try again." };
    }
  }
  const saved = await save(imageUrl);
  if (!saved.ok && imageUrl) await deletePublicUrls([imageUrl]);
  return saved;
}

// formData: lessonId, title, body (HTML), image (optional)
export async function postQuestion(formData) {
  const user = await signedIn();
  const input = { userId: user.id, lessonId: String(formData.get("lessonId") ?? ""), title: formData.get("title"), body: formData.get("body") };
  return withPicture(user.id, formData, () => checkQuestion(input), (imageUrl) => askQuestion({ ...input, imageUrl }));
}

// formData: questionId, body (HTML) or text (plain), image (optional)
export async function postReply(formData) {
  const user = await signedIn();
  const body = formData.has("text") ? textToHtml(formData.get("text")) : formData.get("body");
  const input = { userId: user.id, questionId: String(formData.get("questionId") ?? ""), body };
  return withPicture(user.id, formData, (hasImage) => checkReply({ ...input, hasImage }), (imageUrl) => addReply({ ...input, imageUrl }));
}

async function removed(result) {
  if (!result.ok) return result;
  await deletePublicUrls(result.images);
  return { ok: true };
}

export async function deleteQuestion(questionId) {
  const user = await signedIn();
  return removed(await removeQuestion({ userId: user.id, questionId }));
}

export async function deleteReply(replyId) {
  const user = await signedIn();
  return removed(await removeReply({ userId: user.id, replyId }));
}
