import { fail, json, mobileUser } from "@/lib/mobile-api";
import { lessonDetail } from "@/lib/mobile-data";

// GET: one lesson. 404 for a lesson of a course the student does not have; a closed lesson says why and has no content.
export async function GET(request, { params }) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const { id } = await params;
  const lesson = await lessonDetail(who.user.id, id);
  return lesson ? json(lesson) : fail("This lesson was not found.", 404, { code: "not_found" });
}
