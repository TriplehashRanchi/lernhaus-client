import { loadStudentFeed } from "@/lib/community";
import { json, mobileUser } from "@/lib/mobile-api";

const skipOf = (request) => Math.max(0, Math.floor(Number(new URL(request.url).searchParams.get("skip")) || 0));

// GET ?skip=N: one page of the student's main feed (every school they learn from), pinned first, then newest.
export async function GET(request) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  return json(await loadStudentFeed({ userId: who.user.id, skip: skipOf(request) }));
}
