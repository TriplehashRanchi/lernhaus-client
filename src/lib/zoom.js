import { db } from "@/lib/db";
import { decrypt } from "@/lib/crypto";

// Zoom, through a Server-to-Server OAuth app (Zoom App Marketplace > Develop > Build app > Server-to-Server OAuth)
// with the scopes meeting:write:meeting:admin, meeting:read:meeting:admin, meeting:update:meeting:admin,
// meeting:delete:meeting:admin and user:read:user:admin, plus the same four webinar:*:webinar:admin scopes for webinars
// (older apps: meeting:write:admin, meeting:read:admin, webinar:write:admin, webinar:read:admin, user:read:admin).
//
// Each creator connects their own Zoom account under Settings > Zoom (the ZoomAccount table), so meetings are made
// on their account with them as host. A deployment can also set ZOOM_ACCOUNT_ID, ZOOM_CLIENT_ID and
// ZOOM_CLIENT_SECRET (and ZOOM_USER) as a fallback for creators who have not connected one.
//
// Every function takes `creds`: { accountId, clientId, clientSecret, user } (user: the host's email, or "me").

const API = "https://api.zoom.us/v2";

const envCreds = () =>
  process.env.ZOOM_ACCOUNT_ID && process.env.ZOOM_CLIENT_ID && process.env.ZOOM_CLIENT_SECRET
    ? { accountId: process.env.ZOOM_ACCOUNT_ID, clientId: process.env.ZOOM_CLIENT_ID, clientSecret: process.env.ZOOM_CLIENT_SECRET, user: process.env.ZOOM_USER || "me" }
    : null;

// The Zoom keys to use for this creator's workshops, or null when Zoom is not connected.
export async function zoomCredsFor(creatorId) {
  const own = await db.zoomAccount.findUnique({ where: { creatorId } });
  if (own) return { accountId: own.accountId, clientId: own.clientId, clientSecret: decrypt(own.clientSecretEnc), user: own.hostEmail || "me" };
  return envCreds();
}

const tokens = new Map(); // clientId -> { token, until }

async function accessToken(creds) {
  const key = `${creds.accountId}:${creds.clientId}`;
  const hit = tokens.get(key);
  if (hit && hit.until > Date.now()) return hit.token;
  const basic = Buffer.from(`${creds.clientId}:${creds.clientSecret}`).toString("base64");
  const res = await fetch(`https://zoom.us/oauth/token?grant_type=account_credentials&account_id=${encodeURIComponent(creds.accountId)}`, {
    method: "POST",
    headers: { Authorization: `Basic ${basic}` },
    cache: "no-store",
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.access_token) throw new Error(body?.reason || body?.error || `Zoom sign-in failed (${res.status})`);
  tokens.set(key, { token: body.access_token, until: Date.now() + (body.expires_in - 60) * 1000 });
  return body.access_token;
}

async function call(creds, method, path, body) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${await accessToken(creds)}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.message || `Zoom request failed (${res.status})`);
  return data;
}

const host = (creds) => encodeURIComponent(creds.user || "me");
const base = (platform) => (platform === "ZOOM_WEBINAR" ? "webinars" : "meetings");

// Checks a set of keys: returns the host's { email, name } or throws with Zoom's reason.
export async function checkZoom(creds) {
  tokens.delete(`${creds.accountId}:${creds.clientId}`);
  const me = await call(creds, "GET", `/users/${host(creds)}`);
  return { email: me.email ?? null, name: [me.first_name, me.last_name].filter(Boolean).join(" ") || null };
}

// A recurring workshop gets a Zoom "recurring, no fixed time" meeting: one fixed link for every session.
function details({ platform, title, description, startsAt, durationMin, timezone, recurring, waitingRoom, autoRecording }) {
  const webinar = platform === "ZOOM_WEBINAR";
  return {
    topic: title.slice(0, 200),
    agenda: (description ?? "").slice(0, 2000),
    type: recurring ? (webinar ? 6 : 3) : webinar ? 5 : 2,
    ...(recurring ? {} : { start_time: new Date(startsAt).toISOString().replace(/\.\d{3}Z$/, "Z") }),
    duration: durationMin,
    timezone,
    settings: {
      auto_recording: autoRecording ? "cloud" : "none",
      ...(webinar ? {} : { waiting_room: Boolean(waitingRoom), join_before_host: false }),
    },
  };
}

// Returns { id, joinUrl }.
export async function createZoom(creds, w) {
  const data = await call(creds, "POST", `/users/${host(creds)}/${base(w.platform)}`, details(w));
  return { id: String(data.id), joinUrl: data.join_url };
}

export async function updateZoom(creds, id, w) {
  await call(creds, "PATCH", `/${base(w.platform)}/${encodeURIComponent(id)}`, details(w));
}

export async function deleteZoom(creds, platform, id) {
  try {
    await call(creds, "DELETE", `/${base(platform)}/${encodeURIComponent(id)}`);
  } catch {
    // Already gone on Zoom's side, or the account was disconnected: nothing to do.
  }
}

// The host's start link. Zoom's start links expire after a few hours, so a fresh one is fetched each time.
export async function zoomHostUrl(creds, platform, id) {
  const data = await call(creds, "GET", `/${base(platform)}/${encodeURIComponent(id)}`);
  return data.start_url;
}
