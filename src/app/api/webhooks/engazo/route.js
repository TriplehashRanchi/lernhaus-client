import { createHmac, timingSafeEqual } from "node:crypto";
import { handleEngazoEvent, whatsappOn } from "@/lib/whatsapp";

// Engazo's events for every school of this deployment: a number connected, a template approved, a message
// delivered. Register this address once per deployment (docs/LMS-INTEGRATION.md, step 5); the secret it gives
// goes in ENGAZO_WEBHOOK_SECRET. The signature proves the call is Engazo's.

const MAX_BYTES = 256 * 1024;
const json = (body, status = 200) => Response.json(body, { status });

// The header is "t=<seconds>,v1=<hex>": an HMAC of "<t>.<body>", not older than 5 minutes.
function isFromEngazo(raw, header, secret) {
  const [, t, v1] = /^t=(\d+),v1=([0-9a-f]{64})/.exec(header ?? "") ?? [];
  if (!secret || !t || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${t}.${raw}`).digest("hex");
  return timingSafeEqual(Buffer.from(v1), Buffer.from(expected));
}

export async function POST(request) {
  if (!whatsappOn()) return json({ error: "not found" }, 404);
  const raw = await request.text(); // the exact text: the signature is made from it
  if (Buffer.byteLength(raw) > MAX_BYTES) return json({ error: "too large" }, 413);
  if (!isFromEngazo(raw, request.headers.get("engazo-signature"), process.env.ENGAZO_WEBHOOK_SECRET)) return json({ error: "bad signature" }, 400);
  let event;
  try {
    event = JSON.parse(raw);
  } catch {
    return json({ error: "bad body" }, 400);
  }
  try {
    await handleEngazoEvent(event);
  } catch (error) {
    // Engazo sends it again.
    console.error("engazo event failed", event?.type, error?.message ?? error);
    return json({ error: "failed" }, 500);
  }
  return json({ ok: true });
}
