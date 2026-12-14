import { db } from "@/lib/db";
import { parseLead, saveLead } from "@/lib/leads";
import { rateLimit } from "@/lib/rate-limit";

// Each school's lead webhook: POST /api/webhooks/leads/<secret key>, with JSON or an ordinary HTML form.
// The key in the address is what proves the caller may add leads.

const MAX_BYTES = 32 * 1024;

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

async function readBody(request) {
  if (Number(request.headers.get("content-length")) > MAX_BYTES) return { tooBig: true };
  const raw = await request.text();
  if (Buffer.byteLength(raw) > MAX_BYTES) return { tooBig: true };
  const type = request.headers.get("content-type") ?? "";
  try {
    if (type.includes("multipart/form-data")) {
      const form = await new Response(raw, { headers: { "content-type": type } }).formData();
      return { body: Object.fromEntries([...form].filter(([, v]) => typeof v === "string")) };
    }
    if (type.includes("application/x-www-form-urlencoded")) return { body: Object.fromEntries(new URLSearchParams(raw)) };
    return { body: JSON.parse(raw) };
  } catch {
    return { body: null };
  }
}

export async function POST(request, { params }) {
  const { key } = await params;
  const hook = await db.leadHook.findUnique({ where: { key: String(key).slice(0, 100) }, include: { creator: { select: { isDemo: true } } } });
  if (!hook || hook.creator.isDemo) {
    // Slows down anyone guessing addresses.
    const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
    const gate = await rateLimit({ key: `lead-miss:ip:${ip}`, max: 20, windowSeconds: 600 });
    return gate.ok ? json({ error: "unknown address" }, 404) : json({ error: "too many requests" }, 429);
  }
  const gate = await rateLimit({ key: `lead:${hook.creatorId}`, max: 60, windowSeconds: 60 });
  if (!gate.ok) return json({ error: "too many requests" }, 429);

  const { body, tooBig } = await readBody(request);
  if (tooBig) return json({ error: "too large" }, 413);
  const parsed = parseLead(body);
  if (parsed.error) return json({ error: parsed.error }, 400);

  try {
    const { created } = await saveLead(hook.creatorId, parsed.lead);
    return json({ ok: true, created });
  } catch (error) {
    console.error("lead webhook failed", error.message);
    return json({ error: "could not save the lead" }, 500);
  }
}
