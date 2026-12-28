// The client for HashCal's API, where a school's booking pages and bookings live. Each school has its own API key
// (see src/lib/hashcal-account.js). Server only: a key must never reach a browser.

const API = () => process.env.HASHCAL_API_URL || "https://calapi.hashboard.in";

export class HashcalError extends Error {
  constructor(status, message) {
    super(message || `HashCal answered ${status}`);
    this.name = "HashcalError";
    this.status = status; // 0 = no answer
  }
}

// path starts with /api/v1. Leave the key out for HashCal's public routes.
export async function hashcal(method, path, { key, body, timeoutMs = 15_000 } = {}) {
  let res;
  try {
    res = await fetch(`${API()}${path}`, {
      method,
      headers: {
        ...(key ? { Authorization: `Bearer ${key}` } : {}),
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (cause) {
    throw new HashcalError(0, `HashCal did not answer (${cause?.name ?? "error"})`);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new HashcalError(res.status, typeof data?.error === "string" ? data.error : undefined);
  // A page that answers 200 with something that is not JSON is not HashCal's API.
  if (data === null) throw new HashcalError(0, "HashCal sent an answer we could not read");
  return data;
}

// What the school is told.
export function hashcalMessage(error) {
  if (!(error instanceof HashcalError)) throw error;
  if (error.status === 401) return "Your HashCal key no longer works. Paste a new one.";
  if (error.status === 0 || error.status >= 500) return "HashCal isn't answering. Try again.";
  return error.message;
}
