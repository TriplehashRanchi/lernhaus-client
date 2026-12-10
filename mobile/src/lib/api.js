import * as SecureStore from "expo-secure-store";
import { API_URL } from "@/lib/config";

// Everything the app asks of the server (src/app/api/mobile/v1 in the website's code). The session lives in the phone's
// secure storage, in three small values (some phones refuse one big value). A call that gets "401" renews the session
// once and tries again; if the server says the session is really over, the app signs the student out.

const KEYS = { access: "ap.access", refresh: "ap.refresh", expires: "ap.expires" };
let session = null; // { accessToken, refreshToken, expiresAt } (seconds)
let onSignedOut = () => {};
let renewing = null;

export const setSignedOutHandler = (fn) => {
  onSignedOut = fn;
};

export async function loadSession() {
  try {
    const [accessToken, refreshToken, expires] = await Promise.all(Object.values(KEYS).map((k) => SecureStore.getItemAsync(k)));
    session = accessToken && refreshToken ? { accessToken, refreshToken, expiresAt: Number(expires) || 0 } : null;
  } catch {
    session = null;
  }
  return session;
}

async function saveSession(next) {
  session = next;
  await Promise.all([
    SecureStore.setItemAsync(KEYS.access, next.accessToken),
    SecureStore.setItemAsync(KEYS.refresh, next.refreshToken),
    SecureStore.setItemAsync(KEYS.expires, String(next.expiresAt)),
  ]);
}

async function forgetSession() {
  session = null;
  await Promise.all(Object.values(KEYS).map((k) => SecureStore.deleteItemAsync(k).catch(() => {})));
}

const NETWORK = { ok: false, status: 0, data: { error: "We can't reach the server. Check your internet connection and try again.", code: "network" } };
const SIGN_IN = { ok: false, status: 401, data: { error: "Please sign in.", code: "unauthorised" } };

async function send(path, { method = "GET", body, token } = {}) {
  try {
    const res = await fetch(`${API_URL}/api/mobile/v1${path}`, {
      method,
      headers: { Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    let data = null;
    try {
      data = await res.json();
    } catch {
      // not JSON: the server had a problem
    }
    return { ok: res.ok, status: res.status, data: data ?? { error: "Something went wrong. Please try again." } };
  } catch {
    return NETWORK;
  }
}

// One renewal at a time, even when several screens ask at once.
function renew() {
  renewing ??= (async () => {
    const result = await send("/auth/refresh", { method: "POST", body: { refreshToken: session?.refreshToken } });
    if (result.ok) {
      await saveSession(result.data.session);
      return true;
    }
    // Only an answer from the server ends the session; having no network does not.
    if (result.status === 401 || result.status === 403) {
      await forgetSession();
      onSignedOut();
    }
    return false;
  })().finally(() => {
    renewing = null;
  });
  return renewing;
}

// A call that needs the student to be signed in.
async function authed(path, options) {
  if (!session) return SIGN_IN;
  if (session.expiresAt && session.expiresAt - Date.now() / 1000 < 60) await renew();
  if (!session) return SIGN_IN;
  let result = await send(path, { ...options, token: session.accessToken });
  if (result.status === 401 && (await renew()) && session) result = await send(path, { ...options, token: session.accessToken });
  return result;
}

export const api = {
  requestCode: (email) => send("/auth/request-code", { method: "POST", body: { email } }),
  async verifyCode(email, code) {
    const result = await send("/auth/verify", { method: "POST", body: { email, code } });
    if (result.ok) await saveSession(result.data.session);
    return result;
  },
  async logout() {
    if (session) await send("/auth/logout", { method: "POST", token: session.accessToken });
    await forgetSession();
  },
  me: () => authed("/me"),
  courses: () => authed("/courses"),
  course: (id) => authed(`/courses/${encodeURIComponent(id)}`),
  lesson: (id) => authed(`/lessons/${encodeURIComponent(id)}`),
  quiz: (lessonId) => authed(`/lessons/${encodeURIComponent(lessonId)}/assignment`),
  startQuiz: (lessonId) => authed(`/lessons/${encodeURIComponent(lessonId)}/assignment/start`, { method: "POST", body: {} }),
  submitQuiz: (lessonId, attemptId, answers) => authed(`/lessons/${encodeURIComponent(lessonId)}/assignment/submit`, { method: "POST", body: { attemptId, answers } }),
  complete: (id, done = true) => authed(`/lessons/${encodeURIComponent(id)}/complete`, { method: "POST", body: { done } }),
};
