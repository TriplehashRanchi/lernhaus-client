// The client for Engazo's API, which sends WhatsApp for the schools of this deployment (docs/LMS-INTEGRATION.md).
// Server only: the key must never reach a browser.

const API = () => process.env.ENGAZO_API_URL || "https://api.engazo.in";

export class EngazoError extends Error {
  constructor(status, error) {
    super(error?.message || `Engazo answered ${status}`);
    this.status = status; // 0 = no answer
    this.code = error?.code ?? null; // never changes, use it in code
    this.field = error?.field ?? null;
    this.skipped = error?.skipped ?? null; // on no_recipients: who was left out and why
  }
}

// A partner key acts for many schools, so each call names one. A normal workspace key has only its own.
const isPartnerKey = () => (process.env.ENGAZO_API_KEY ?? "").startsWith("ep_");

// school: the Creator.id. Leave it out for calls about the partner itself (/workspaces, the shared webhook).
// key: the Idempotency-Key. Sending the same request with the same key again never does the work twice.
// timeoutMs: how long to wait for an answer.
export async function engazo(method, path, { school, body, key, timeoutMs = 15_000 } = {}) {
  let res;
  try {
    res = await fetch(`${API()}/v1${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${process.env.ENGAZO_API_KEY}`,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(school && isPartnerKey() ? { "Engazo-Workspace": `ext:${school}` } : {}),
        ...(key ? { "Idempotency-Key": key } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (cause) {
    throw new EngazoError(0, { code: "no_answer", message: `Engazo did not answer (${cause?.name ?? "error"})` });
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    // An address Engazo does not know answers { error: "Not found" } instead of { error: { code, message } }.
    const error = data?.error && typeof data.error === "object" ? data.error : { code: res.status === 404 ? "not_found" : null, message: typeof data?.error === "string" ? data.error : undefined };
    throw new EngazoError(res.status, error);
  }
  return data;
}

// Worth trying again later with the same key. Everything else fails the same way every time.
export const canRetry = (e) => e instanceof EngazoError && (e.status === 0 || e.status === 429 || e.status >= 500);
