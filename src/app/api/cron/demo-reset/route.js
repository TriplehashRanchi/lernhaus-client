import { resetDemo } from "@/lib/demo/reset";
import { cronAuthorised, cronJson } from "@/lib/cron-auth";

// Empties the shared demo school and builds it again. Called once a night (03:00 IST) with the header
//   Authorization: Bearer <CRON_SECRET>
// See docs/OPERATIONS.md. Running it twice is harmless: each run replaces the school with fresh sample data.

export async function GET(request) {
  if (!cronAuthorised(request)) return cronJson({ error: "unauthorised" }, 401);
  try {
    return cronJson({ ok: true, ...(await resetDemo()) });
  } catch (error) {
    console.error("demo reset failed", error);
    // A mistake in content.js is passed on as it is, so the owner can fix the file; anything else stays generic.
    const message = String(error?.message);
    return cronJson({ error: message.startsWith("content.js:") ? message : "failed" }, 500);
  }
}
