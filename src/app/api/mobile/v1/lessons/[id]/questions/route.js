import { askQuestion, checkQuestion, listQuestions, textToHtml } from "@/lib/qna";
import { fail, json, mobileUser, readJson } from "@/lib/mobile-api";
import { withPicture } from "@/lib/mobile-qna";

// The questions of a lesson (its Q&A), as on the website (lib/qna.js decides who may read, ask and reply).

// GET ?page=1: ten questions, newest first. Returns { questions, total, page, pages }.
export async function GET(request, { params }) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const { id } = await params;
  const page = new URL(request.url).searchParams.get("page");
  const res = await listQuestions({ userId: who.user.id, lessonId: String(id ?? ""), page });
  if (res.error) return fail(res.error, 404, { code: "not_found" });
  return json({ questions: res.questions, total: res.total, page: res.page, pages: res.pages });
}

// POST { title, body? (formatted text, as HTML) or text? (plain), image? (base64 of a JPG, PNG or WebP of up to 2 MB) }:
// asks a question. The HTML is cleaned the same way as the website's editor. Returns { id }.
export async function POST(request, { params }) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const { id } = await params;
  const { title, body, text, image } = await readJson(request);
  const input = { userId: who.user.id, lessonId: String(id ?? ""), title, body: typeof body === "string" ? body : textToHtml(text) };
  return withPicture(request, who.user.id, image, () => checkQuestion(input), (imageUrl) => askQuestion({ ...input, imageUrl }));
}
