import { cronAuthorised, cronJson } from "@/lib/cron-auth";
import { reconcileOrders } from "@/lib/reconcile";

// Called on a schedule (every 10-15 minutes is plenty) by a cron service. It must send the header
//   Authorization: Bearer <CRON_SECRET>
// See docs/OPERATIONS.md.

export async function GET(request) {
  if (!cronAuthorised(request)) return cronJson({ error: "unauthorised" }, 401);
  try {
    return cronJson({ ok: true, ...(await reconcileOrders()) });
  } catch (error) {
    console.error("reconcile-orders failed", error);
    return cronJson({ error: "failed" }, 500);
  }
}
