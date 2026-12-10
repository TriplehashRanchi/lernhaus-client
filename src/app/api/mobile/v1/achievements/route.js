import { studentAchievements } from "@/lib/gamification";
import { periodFrom } from "@/lib/gamification-meta";
import { json, mobileUser } from "@/lib/mobile-api";

// GET ?period=all|month|week: the student's points, badges, rank and leaderboard, one block for each coach who
// switched points on (the same as the website's Achievements). Returns { period, blocks }.
export async function GET(request) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const period = periodFrom(new URL(request.url).searchParams.get("period"));
  return json({ period, blocks: await studentAchievements({ userId: who.user.id, period }) });
}
