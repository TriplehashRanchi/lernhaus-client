import { headers } from "next/headers";
import { db } from "@/lib/db";

// A simple limiter that keeps its counts in the database, so it works the same on every server
// instance. "key" says what is limited and for whom, for example `checkout:ip:1.2.3.4`.
//
//   const gate = await rateLimit({ key: `checkout:ip:${ip}`, max: 20, windowSeconds: 600 });
//   if (!gate.ok) return { error: tooManyMessage(gate.retryAfter) };
//
// If the database check itself fails the action is allowed: a limiter problem must never stop
// real customers from buying.

export async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "unknown";
}

export async function rateLimit({ key, max, windowSeconds }) {
  try {
    const since = new Date(Date.now() - windowSeconds * 1000);
    const hits = await db.rateLimitHit.findMany({
      where: { key, createdAt: { gte: since } },
      orderBy: { createdAt: "asc" },
      select: { createdAt: true },
      take: max,
    });
    if (hits.length >= max) {
      const retryAfter = Math.max(1, Math.ceil((hits[0].createdAt.getTime() + windowSeconds * 1000 - Date.now()) / 1000));
      return { ok: false, retryAfter };
    }
    await db.rateLimitHit.create({ data: { key } });
    // Housekeeping: now and then drop rows that no window can still need.
    if (Math.random() < 0.02) {
      await db.rateLimitHit.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } } });
    }
    return { ok: true };
  } catch (error) {
    console.error("rate limit check failed", error.message);
    return { ok: true };
  }
}

// "in 3 minutes" / "in 40 seconds" for the message shown to the person.
export function waitText(seconds) {
  if (seconds < 90) return `${seconds} seconds`;
  const minutes = Math.ceil(seconds / 60);
  return minutes < 90 ? `${minutes} minutes` : `${Math.ceil(minutes / 60)} hours`;
}
