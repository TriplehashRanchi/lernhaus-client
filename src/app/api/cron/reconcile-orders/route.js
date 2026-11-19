import { timingSafeEqual } from "node:crypto";
import { reconcileOrders } from "@/lib/reconcile";

// Called on a schedule (every 10-15 minutes is plenty) by a cron service. It must send the header
//   Authorization: Bearer <CRON_SECRET>
// See docs/OPERATIONS.md.

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

function authorised(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const wanted = Buffer.from(`Bearer ${secret}`);
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}

export async function GET(request) {
  if (!authorised(request)) return json({ error: "unauthorised" }, 401);
  try {
    return json({ ok: true, ...(await reconcileOrders()) });
  } catch (error) {
    console.error("reconcile-orders failed", error);
    return json({ error: "failed" }, 500);
  }
}
