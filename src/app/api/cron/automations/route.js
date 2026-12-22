import { runAutomations } from "@/lib/automations";
import { cronAuthorised, cronJson } from "@/lib/cron-auth";
import { runWhatsappAutomations } from "@/lib/whatsapp-automations";

// Sends the automatic emails, and the automatic WhatsApp messages, that are due. Called on a schedule (every
// 15 minutes) with the header
//   Authorization: Bearer <CRON_SECRET>
// See docs/OPERATIONS.md. Running it twice is harmless: nobody gets the same message twice.

export async function GET(request) {
  if (!cronAuthorised(request)) return cronJson({ error: "unauthorised" }, 401);
  try {
    const emails = await runAutomations();
    // Apart from the emails: a problem with WhatsApp must not fail the run.
    const whatsapp = await runWhatsappAutomations().catch((error) => {
      console.error("whatsapp automations failed", error);
      return { error: "failed" };
    });
    return cronJson({ ok: true, ...emails, whatsapp });
  } catch (error) {
    console.error("automations failed", error);
    return cronJson({ error: "failed" }, 500);
  }
}
