import { fail, json, limited, mobileUser, readJson } from "@/lib/mobile-api";
import { REPORT_REASONS, reportContent } from "@/lib/moderation";

// GET: the reasons a student can pick from. Returns { reasons: [{ id, label }] }.
export async function GET(request) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  return json({ reasons: REPORT_REASONS });
}

// POST { kind: "POST" | "COMMENT" | "MESSAGE", targetId, reason, details? }: reports it to the school's creator.
// Reporting the same thing twice is fine. Returns { ok }.
export async function POST(request) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const slow = await limited(request, "report", { max: 30, windowSeconds: 60 * 60, by: who.user.id });
  if (slow) return slow;
  const { kind, targetId, reason, details } = await readJson(request);
  const res = await reportContent({ userId: who.user.id, kind, targetId, reason, details });
  if (!res.ok) return fail(res.error, 400, { code: "invalid" });
  return json({ ok: true });
}
