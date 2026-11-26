import { timingSafeEqual } from "node:crypto";

// The scheduled endpoints are called by a scheduler, not a signed-in person. It must send
//   Authorization: Bearer <CRON_SECRET>
export function cronAuthorised(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const wanted = Buffer.from(`Bearer ${secret}`);
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}

export const cronJson = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
