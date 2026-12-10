import { fail, json, mobileUser } from "@/lib/mobile-api";
import { startAttempt, studentAssignment } from "@/lib/assignments";

// POST: starts an attempt (the timer starts now), or returns the one already open. Answers with the assignment as GET does.
export async function POST(request, { params }) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const { id } = await params;
  const lessonId = String(id ?? "");
  const started = await startAttempt({ userId: who.user.id, lessonId });
  if (started.error) return fail(started.error, 400, { code: "cannot_start" });
  const view = await studentAssignment({ userId: who.user.id, lessonId });
  if (view.error) return fail(view.error, 404, { code: "not_found" });
  const { ok, ...rest } = view;
  return json(rest);
}
