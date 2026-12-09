import { db } from "@/lib/db";
import { setLessonCompleteFor } from "@/lib/learn-progress";
import { fail, json, mobileUser, readJson } from "@/lib/mobile-api";

// POST { done?: true }: marks the lesson done (or not done with done: false), with the website's rules: the section must
// be open, and a published assignment is completed by handing it in.
export async function POST(request, { params }) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const { id } = await params;
  const body = await readJson(request);
  const row = await db.lesson.findUnique({ where: { id: String(id ?? "") }, select: { module: { select: { courseId: true } } } });
  if (!row) return fail("This lesson was not found.", 404, { code: "not_found" });
  const result = await setLessonCompleteFor(who.user, { courseId: row.module.courseId, lessonId: id, done: body.done !== false });
  if (result.error) return fail(result.error, result.error.includes("not found") ? 404 : 403, { code: result.error.includes("not found") ? "not_found" : "forbidden" });
  return json(result);
}
