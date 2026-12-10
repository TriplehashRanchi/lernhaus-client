import { fail, json, mobileUser } from "@/lib/mobile-api";
import { studentAssignment } from "@/lib/assignments";

// GET: the assignment (quiz) on a lesson, as the website's page shows it: not ready, the start page, an open attempt
// (questions without the right answers, and the seconds left) or the last result. Same rules as the website.
export async function GET(request, { params }) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const { id } = await params;
  const view = await studentAssignment({ userId: who.user.id, lessonId: String(id ?? "") });
  if (view.error) return fail(view.error, 404, { code: "not_found" });
  const { ok, ...rest } = view;
  return json(rest);
}
