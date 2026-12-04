import { createHash } from "node:crypto";
import { connection } from "next/server";
import { db } from "@/lib/db";
import { isProtectedVideo } from "@/lib/demo/media.js";

// Bunny Stream: videos are uploaded from the creator's browser straight to Bunny (TUS), and
// students watch them in Bunny's player through a link that expires. Three settings are needed
// (see .env.example). The library API key never leaves the server.

const API = "https://video.bunnycdn.com";
export const TUS_ENDPOINT = `${API}/tusupload`;
export const MAX_VIDEO_BYTES = 4 * 1024 * 1024 * 1024; // 4 GB
const UPLOAD_WINDOW_SECONDS = 6 * 60 * 60;
const WATCH_WINDOW_SECONDS = 6 * 60 * 60;

const sha256 = (text) => createHash("sha256").update(text).digest("hex");

export function bunnyConfigured() {
  return Boolean(process.env.BUNNY_STREAM_LIBRARY_ID && process.env.BUNNY_STREAM_API_KEY && process.env.BUNNY_STREAM_TOKEN_KEY);
}

const libraryId = () => process.env.BUNNY_STREAM_LIBRARY_ID;

async function call(path, { method = "GET", body } = {}) {
  const res = await fetch(`${API}/library/${libraryId()}${path}`, {
    method,
    headers: {
      AccessKey: process.env.BUNNY_STREAM_API_KEY,
      accept: "application/json",
      ...(body ? { "content-type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  if (!res.ok) {
    const error = new Error(`Bunny ${method} ${path} failed with ${res.status}`);
    error.status = res.status;
    throw error;
  }
  return res.status === 204 ? null : res.json().catch(() => null);
}

// Makes an empty video on Bunny and returns what the browser needs to upload the file to it.
export async function createUpload(title) {
  const video = await call("/videos", { method: "POST", body: { title: String(title).slice(0, 200) } });
  const videoId = video.guid;
  const expire = Math.floor(Date.now() / 1000) + UPLOAD_WINDOW_SECONDS;
  return {
    videoId,
    endpoint: TUS_ENDPOINT,
    headers: {
      AuthorizationSignature: sha256(`${libraryId()}${process.env.BUNNY_STREAM_API_KEY}${expire}${videoId}`),
      AuthorizationExpire: String(expire),
      VideoId: videoId,
      LibraryId: String(libraryId()),
    },
  };
}

// Bunny's numbers: 0 created, 1 uploaded, 2 processing, 3 transcoding, 4 finished, 5 error, 6 upload failed.
export function statusFromBunny(code) {
  if (code === 4) return "READY";
  if (code === 5 || code === 6) return "FAILED";
  if (code === 0) return "UPLOADING";
  return "PROCESSING";
}

export async function fetchVideo(videoId) {
  const v = await call(`/videos/${encodeURIComponent(videoId)}`);
  return { status: statusFromBunny(v.status), durationSec: v.length > 0 ? Math.round(v.length) : null };
}

// Checks Bunny and stores the result on the lesson. Returns the lesson's status.
export async function syncVideoStatus(lessonId, videoId) {
  try {
    const { status, durationSec } = await fetchVideo(videoId);
    await db.lesson.update({ where: { id: lessonId }, data: { videoStatus: status, ...(durationSec ? { durationSec } : {}) } });
    return status;
  } catch {
    return null;
  }
}

// Best effort: a failure here must never block deleting a lesson. The demo school's shared sample
// videos are never deleted.
export async function deleteVideo(videoId) {
  if (!videoId || !bunnyConfigured() || isProtectedVideo(videoId)) return;
  try {
    await call(`/videos/${encodeURIComponent(videoId)}`, { method: "DELETE" });
  } catch (error) {
    if (error.status !== 404) console.error("Could not delete a video on Bunny", error.message);
  }
}

// A player link that works for a few hours. Only call it after checking the student's access.
export async function signedEmbedUrl(videoId) {
  await connection();
  const expires = Math.floor(Date.now() / 1000) + WATCH_WINDOW_SECONDS;
  const token = sha256(`${process.env.BUNNY_STREAM_TOKEN_KEY}${videoId}${expires}`);
  const params = new URLSearchParams({ token, expires: String(expires), autoplay: "false", preload: "true", responsive: "true" });
  return `https://iframe.mediadelivery.net/embed/${libraryId()}/${encodeURIComponent(videoId)}?${params}`;
}
