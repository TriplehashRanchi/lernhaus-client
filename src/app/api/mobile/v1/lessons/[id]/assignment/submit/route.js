import { fail, json, mobileUser, readJson } from "@/lib/mobile-api";
import { studentAssignment, submitAttempt } from "@/lib/assignments";

// POST { attemptId, answers }: hands in the open attempt. `answers` is { questionId: [optionId, ...] } for choice
// questions and { questionId: "text" } for written ones. Late answers (after the time limit) are ignored, as on the
// website. Answers with the assignment as GET does, which now has the result.
export async function POST(request, { params }) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const { id } = await params;
  const lessonId = String(id ?? "");
  const body = await readJson(request);
  const done = await submitAttempt({ userId: who.user.id, attemptId: body.attemptId, answers: body.answers && typeof body.answers === "object" ? body.answers : {} });
  if (done.error) return fail(done.error, 404, { code: "not_found" });
  const view = await studentAssignment({ userId: who.user.id, lessonId });
  if (view.error) return fail(view.error, 404, { code: "not_found" });
  const { ok, ...rest } = view;
  return json(rest);
}
