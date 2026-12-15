import * as SecureStore from "expo-secure-store";
import * as FileSystem from "expo-file-system/legacy";
import { API_URL } from "@/lib/config";

// A local file's contents as base64, read with the normal loader (which can open any file the app was given).
async function readAsBase64(uri) {
  const blob = await (await fetch(uri)).blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the file"));
    reader.readAsDataURL(blob);
  });
}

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
  // Live sessions of what the student bought, soonest first; joinUrl is set only while a session is open.
  // tab "completed": the sessions that are over, latest first.
  workshops: (tab = "upcoming") => authed(tab === "completed" ? "/workshops?tab=completed" : "/workshops"),
  // Certificates the student earned, newest first; each has a public page on the website (path).
  certificates: () => authed("/certificates"),
  // Points, badges, rank and leaderboard per coach; period is "all", "month" or "week".
  achievements: (period = "all") => authed(`/achievements?period=${encodeURIComponent(period)}`),
  // A school's storefront, like the website's /c/<slug>: { creator, sections }.
  storefront: (slug) => authed(`/storefront?slug=${encodeURIComponent(slug)}`),
  // Affiliate: one block for each coach the student promotes (figures, links, sales, payments, payment details).
  affiliate: () => authed("/affiliate"),
  // Where one coach pays this affiliate: { accountName, accountNumber, accountNumberConfirm, ifsc, upiId, removeBank }.
  saveAffiliatePayment: (id, details) => authed(`/affiliate/${encodeURIComponent(id)}/payment`, { method: "PUT", body: details }),
  // Everything the student bought (paid, free or refunded), newest first.
  purchases: () => authed("/me/purchases"),
  // Profile: name and phone; the photo as base64 (JPG, PNG or WebP, up to 2 MB), or none.
  updateProfile: ({ name, phone }) => authed("/me", { method: "PATCH", body: { name, phone } }),
  setAvatar: (base64) => authed("/me/avatar", { method: "POST", body: { image: base64 } }),
  removeAvatar: () => authed("/me/avatar", { method: "DELETE" }),
  // Deletes the account for good (confirm must be "DELETE").
  deleteAccount: (confirm) => authed("/me", { method: "DELETE", body: { confirm } }),
  courses: () => authed("/courses"),
  course: (id) => authed(`/courses/${encodeURIComponent(id)}`),
  lesson: (id) => authed(`/lessons/${encodeURIComponent(id)}`),
  quiz: (lessonId) => authed(`/lessons/${encodeURIComponent(lessonId)}/assignment`),
  startQuiz: (lessonId) => authed(`/lessons/${encodeURIComponent(lessonId)}/assignment/start`, { method: "POST", body: {} }),
  submitQuiz: (lessonId, attemptId, answers) => authed(`/lessons/${encodeURIComponent(lessonId)}/assignment/submit`, { method: "POST", body: { attemptId, answers } }),
  complete: (id, done = true) => authed(`/lessons/${encodeURIComponent(id)}/complete`, { method: "POST", body: { done } }),
  // A lesson's comments (newest first, each with its replies) and its Q&A, as on the website.
  lessonComments: (lessonId, take = 20) => authed(`/lessons/${encodeURIComponent(lessonId)}/comments?take=${take}`),
  addLessonComment: (lessonId, body, parentId) => authed(`/lessons/${encodeURIComponent(lessonId)}/comments`, { method: "POST", body: { body, parentId } }),
  deleteLessonComment: (id) => authed(`/lesson-comments/${encodeURIComponent(id)}`, { method: "DELETE" }),
  questions: (lessonId, page = 1) => authed(`/lessons/${encodeURIComponent(lessonId)}/questions?page=${page}`),
  // body: formatted text as HTML (or text: plain); image: base64 of a JPG, PNG or WebP of up to 2 MB, or nothing.
  askQuestion: (lessonId, { title, body, text, image }) => authed(`/lessons/${encodeURIComponent(lessonId)}/questions`, { method: "POST", body: { title, body, text, image } }),
  question: (id) => authed(`/questions/${encodeURIComponent(id)}`),
  deleteQuestion: (id) => authed(`/questions/${encodeURIComponent(id)}`, { method: "DELETE" }),
  replyToQuestion: (id, { body, text, image }) => authed(`/questions/${encodeURIComponent(id)}/replies`, { method: "POST", body: { body, text, image } }),
  deleteReply: (id) => authed(`/question-replies/${encodeURIComponent(id)}`, { method: "DELETE" }),

  // Community
  communityMenu: () => authed("/community/menu"),
  feed: (skip = 0) => authed(`/community/feed?skip=${skip}`),
  channel: (id, skip = 0) => authed(`/community/channels/${encodeURIComponent(id)}?skip=${skip}`),
  post: (id) => authed(`/community/posts/${encodeURIComponent(id)}`),
  like: (id) => authed(`/community/posts/${encodeURIComponent(id)}/like`, { method: "POST", body: {} }),
  viewPost: (id) => authed(`/community/posts/${encodeURIComponent(id)}/view`, { method: "POST", body: {} }),
  comments: (postId, skip = 0) => authed(`/community/posts/${encodeURIComponent(postId)}/comments?skip=${skip}`),
  addComment: (postId, body) => authed(`/community/posts/${encodeURIComponent(postId)}/comments`, { method: "POST", body: { body } }),
  deleteComment: (id) => authed(`/community/comments/${encodeURIComponent(id)}`, { method: "DELETE" }),

  // Messages: scope is "dm" (the conversation with the school) or "channel" (a channel's chat).
  inbox: () => authed("/community/inbox"),
  liveConfig: () => authed("/community/live"),
  openConversation: (creatorId) => authed("/community/conversations", { method: "POST", body: { creatorId } }),
  messages: (scope, id, { before, after } = {}) => authed(`/community/chat/${scope}/${encodeURIComponent(id)}${before ? `?before=${encodeURIComponent(before)}` : after ? `?after=${encodeURIComponent(after)}` : ""}`),
  sendMessage: (scope, id, body, attachment) => authed(`/community/chat/${scope}/${encodeURIComponent(id)}`, { method: "POST", body: { body, attachment } }),
  markRead: (scope, id) => authed(`/community/chat/${scope}/${encodeURIComponent(id)}/read`, { method: "POST", body: {} }),
  editMessage: (id, body) => authed(`/community/messages/${encodeURIComponent(id)}`, { method: "PATCH", body: { body } }),
  deleteMessage: (id) => authed(`/community/messages/${encodeURIComponent(id)}`, { method: "DELETE" }),
  // Reporting and blocking (kind: "POST" | "COMMENT" | "MESSAGE").
  report: ({ kind, targetId, reason, details }) => authed("/community/reports", { method: "POST", body: { kind, targetId, reason, details } }),
  blocked: () => authed("/community/blocks"),
  block: (userId) => authed("/community/blocks", { method: "POST", body: { userId } }),
  unblock: (userId) => authed(`/community/blocks/${encodeURIComponent(userId)}`, { method: "DELETE" }),
  // Uploads a file (picked on the phone) for a chat: asks for an upload address, then sends the file straight to storage.
  // Returns { ok, attachment: { path, name } } or { ok: false, error }.
  async uploadChatFile(scope, id, { uri, name, size }) {
    const start = await authed(`/community/chat/${scope}/${encodeURIComponent(id)}/upload`, { method: "POST", body: { name, size } });
    if (!start.ok) return { ok: false, error: start.data?.error ?? "Could not start the upload." };
    // Streams the file from the phone's storage as the request body. (A fetch with a Blob body sends almost nothing on
    // Android.)
    const put = (from) =>
      FileSystem.uploadAsync(start.data.uploadUrl, from, {
        httpMethod: "PUT",
        headers: { "Content-Type": start.data.contentType },
        uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
      });
    let res;
    try {
      res = await put(uri);
    } catch (first) {
      // In Expo Go the file picker keeps files in a folder the file tool may not read (a real build has no such limit).
      // Read the file with the normal loader instead, keep a copy in the app's own cache, and upload that.
      console.warn("Chat upload refused, retrying from a copy", name, first?.message ?? first);
      const copy = `${FileSystem.cacheDirectory}upload-${Date.now()}`;
      try {
        await FileSystem.writeAsStringAsync(copy, await readAsBase64(uri), { encoding: FileSystem.EncodingType.Base64 });
        res = await put(copy);
      } catch (e) {
        console.warn("Chat upload failed", name, uri, e?.message ?? e);
        return { ok: false, error: "The upload failed. Check your internet connection and try again." };
      } finally {
        FileSystem.deleteAsync(copy, { idempotent: true }).catch(() => {});
      }
    }
    if (res.status < 200 || res.status >= 300) {
      console.warn("Chat upload refused", name, res.status, String(res.body ?? "").slice(0, 300));
      return { ok: false, error: "The upload failed. Please try again." };
    }
    return { ok: true, attachment: { path: start.data.path, name } };
  },
};
