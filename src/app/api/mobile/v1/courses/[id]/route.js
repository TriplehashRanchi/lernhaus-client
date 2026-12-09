import { fail, json, mobileUser } from "@/lib/mobile-api";
import { courseDetail } from "@/lib/mobile-data";

// GET: one course with its sections and lessons. 404 for a course the student does not have.
export async function GET(request, { params }) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const { id } = await params;
  const detail = await courseDetail(who.user.id, id);
  return detail ? json(detail) : fail("This course was not found.", 404, { code: "not_found" });
}
