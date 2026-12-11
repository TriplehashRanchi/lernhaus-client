import { getQuestion, removeQuestion } from "@/lib/qna";
import { deletePublicUrls } from "@/lib/r2";
import { fail, json, mobileUser } from "@/lib/mobile-api";
import { htmlToLines } from "@/lib/mobile-qna";

// GET: one question with all its replies, oldest first. The text comes formatted (`html`, cleaned) and as plain text (`text`).
export async function GET(request, { params }) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const { id } = await params;
  const res = await getQuestion({ userId: who.user.id, questionId: String(id ?? "") });
  if (res.error) return fail(res.error, 404, { code: "not_found" });
  const { body, ...question } = res.question;
  return json({
    canReply: res.canReply,
    section: res.section,
    chapter: res.chapter,
    question: { ...question, html: body, text: htmlToLines(body) },
    replies: res.replies.map(({ body: html, ...reply }) => ({ ...reply, html, text: htmlToLines(html) })),
  });
}

// DELETE: removes the student's own question, with its replies and pictures.
export async function DELETE(request, { params }) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const { id } = await params;
  const res = await removeQuestion({ userId: who.user.id, questionId: String(id ?? "") });
  if (res.error) return fail(res.error, 403, { code: "forbidden" });
  await deletePublicUrls(res.images);
  return json({ ok: true });
}
