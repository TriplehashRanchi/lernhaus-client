"use server";

import { revalidatePath } from "next/cache";
import { requireModule } from "@/lib/auth";
import { adjustPoints, deleteBadge, leaderboard, leaderboardCsv, saveBadge, saveSettings, setCourseEnabled, setLeaderboardVisible } from "@/lib/gamification";
import { periodFrom } from "@/lib/gamification-meta";
import { rateLimit, waitText } from "@/lib/rate-limit";
import { readImage, uploadPublicImage } from "@/lib/storage";

const PATH = "/dashboard/gamification";
const text = (v) => String(v ?? "");

// Runs a change for the signed-in creator and refreshes the gamification pages when it worked.
async function change(fn) {
  const { creator } = await requireModule("gamification", PATH);
  const res = await fn(creator.id);
  if (res.ok) revalidatePath(PATH, "layout");
  return res;
}

export async function savePointSettings(input) {
  return change((id) => saveSettings(id, input));
}

export async function toggleLeaderboard(visible) {
  return change((id) => setLeaderboardVisible(id, Boolean(visible)));
}

export async function toggleCourse(courseId, enabled) {
  return change((id) => setCourseEnabled(id, text(courseId), Boolean(enabled)));
}

export async function saveBadgeAction(input) {
  return change((id) => saveBadge(id, input));
}

export async function deleteBadgeAction(badgeId) {
  return change((id) => deleteBadge(id, text(badgeId)));
}

export async function adjustStudentPoints(userId, amount) {
  return change((id) => adjustPoints(id, text(userId), amount));
}

export async function exportLeaderboard(period) {
  const { creator } = await requireModule("gamification", PATH);
  const rows = await leaderboard({ creatorId: creator.id, period: periodFrom(period) });
  return { ok: true, csv: leaderboardCsv(rows) };
}

// A picture for the points or for a badge, stored in the public image bucket.
export async function uploadGameIcon(formData) {
  const { user, creator } = await requireModule("gamification", PATH);
  const image = await readImage(formData.get("image"));
  if (image.error) return { error: image.error };
  if (image.empty) return { error: "Choose an image." };
  const gate = await rateLimit({ key: `game-icon:${creator.id}`, max: 40, windowSeconds: 60 * 60 });
  if (!gate.ok) return { error: `Too many uploads. Try again in ${waitText(gate.retryAfter)}.` };
  try {
    return { ok: true, url: await uploadPublicImage(user.id, image, "badge") };
  } catch {
    return { error: "Could not upload the image. Please try again." };
  }
}
