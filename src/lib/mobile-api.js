import { createAdminClient } from "@/lib/supabase/admin";
import { syncUser } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin-emails";
import { schoolFor } from "@/lib/team";
import { rateLimit, waitText } from "@/lib/rate-limit";

// What the student phone app (src/app/api/mobile/v1) shares: the answer format, who is calling, and the limits.
// The app sends the session token it got at sign-in in the header
//   Authorization: Bearer <token>
// and never sends a user id: whatever it asks for is limited to the person the token belongs to.

export const json = (data, status = 200, headers = {}) => Response.json(data, { status, headers: { "Cache-Control": "no-store", ...headers } });

// Every problem is { error: "text for the person" } with the right status code, plus `code` for the app to act on.
export const fail = (error, status = 400, extra = {}) => json({ error, ...extra }, status);

export const NOT_A_STUDENT = "This app is for students. Please sign in with your student account.";

// The body of a request as an object (an empty one when it is missing or not JSON).
export async function readJson(request) {
  try {
    const body = await request.json();
    return body && typeof body === "object" && !Array.isArray(body) ? body : {};
  } catch {
    return {};
  }
}

export function ipOf(request) {
  return (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || request.headers.get("x-real-ip") || "unknown";
}

// One account has one role: a platform admin or a school owner or team member uses the website, not this app.
export async function isStudentAccount(user) {
  if (isAdminEmail(user.email)) return false;
  return !(await schoolFor(user.id, user.email));
}

export const bearerToken = (request) => /^Bearer\s+(\S+)$/i.exec(request.headers.get("authorization") ?? "")?.[1] ?? null;

// Who is calling: { user } or { response } to send back (401 for a missing, wrong or expired token).
export async function mobileUser(request) {
  const token = bearerToken(request);
  if (!token) return { response: fail("Please sign in.", 401, { code: "unauthorised" }) };
  let authUser = null;
  try {
    ({
      data: { user: authUser },
    } = await createAdminClient().auth.getUser(token));
  } catch (error) {
    console.error("mobile token check failed", error?.message);
  }
  if (!authUser?.email) return { response: fail("Your session has ended. Please sign in again.", 401, { code: "unauthorised" }) };
  const user = await syncUser(authUser);
  if (!(await isStudentAccount(user))) return { response: fail(NOT_A_STUDENT, 403, { code: "not_a_student" }) };
  return { user, token };
}

// Counts calls per address (or per person) in the database, like the website's limits. Returns a response to send, or null.
export async function limited(request, name, { max, windowSeconds, by }) {
  const gate = await rateLimit({ key: `mobile:${name}:${by ?? `ip:${ipOf(request)}`}`, max, windowSeconds });
  if (gate.ok) return null;
  return fail(`Too many tries. Please wait ${waitText(gate.retryAfter)} and try again.`, 429, { code: "rate", retryAfter: gate.retryAfter });
}

// What the app keeps after signing in.
export const sessionOf = (session) => ({
  accessToken: session.access_token,
  refreshToken: session.refresh_token,
  expiresAt: session.expires_at ?? Math.floor(Date.now() / 1000) + (session.expires_in ?? 3600),
});

// The signed-in person's own details, for the app (My account shows the phone and when they joined).
export const publicUser = (user) => ({ id: user.id, email: user.email, name: user.name ?? null, avatarUrl: user.avatarUrl ?? null, phone: user.phone ?? null, memberSince: user.createdAt ?? null });
