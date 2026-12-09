import { json, mobileUser } from "@/lib/mobile-api";
import { myCourses } from "@/lib/mobile-data";

// GET: the student's courses, with progress.
export async function GET(request) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  return json({ courses: await myCourses(who.user.id) });
}
