import { runAutomations } from "@/lib/automations";
import { cronAuthorised, cronJson } from "@/lib/cron-auth";

// Sends the automatic emails that are due. Called on a schedule (every 15 minutes) with the header
//   Authorization: Bearer <CRON_SECRET>
// See docs/OPERATIONS.md. Running it twice is harmless: nobody gets the same email twice.

export async function GET(request) {
  if (!cronAuthorised(request)) return cronJson({ error: "unauthorised" }, 401);
  try {
    return cronJson({ ok: true, ...(await runAutomations()) });
  } catch (error) {
    console.error("automations failed", error);
    return cronJson({ error: "failed" }, 500);
  }
}
