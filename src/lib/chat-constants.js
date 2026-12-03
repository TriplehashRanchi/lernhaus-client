import { attachmentContentType, attachmentExtension } from "@/lib/lesson-attachments";

// Limits for chat. Kept apart from lib/chat.js (which reads the database) so the browser can use them.

export const BODY_MAX = 2000;
export const PAGE = 40;
const MB = 1024 * 1024;
export const CHAT_MAX_BYTES = 25 * MB; // documents, pictures and audio
export const CHAT_MAX_VIDEO_BYTES = 100 * MB;
export const CHAT_FILE_HINT = "PDF, Word, Excel, PowerPoint, CSV, TXT, ZIP, pictures, audio (up to 25 MB) or video (up to 100 MB).";

// What can be sent in a chat: the types allowed for lesson files, plus short videos.
const VIDEO_TYPES = { mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime" };
export const CHAT_VIDEO_ACCEPT = ".mp4,.webm,.mov";
export const CHAT_IMAGE_ACCEPT = ".png,.jpg,.jpeg,.webp";
export const CHAT_AUDIO_ACCEPT = ".mp3,.m4a,.wav";
export const CHAT_DOCUMENT_ACCEPT = ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt,.rtf,.zip,.epub";
export const chatContentType = (name) => attachmentContentType(name) ?? VIDEO_TYPES[attachmentExtension(name)] ?? null;
export const isVideoMime = (mime) => /^video\//.test(String(mime ?? ""));
export const isAudioMime = (mime) => /^audio\//.test(String(mime ?? ""));
// "image", "video", "audio" or "file": how an attachment is shown.
export const attachmentKind = (mime) => (isImageMime(mime) ? "image" : isVideoMime(mime) ? "video" : isAudioMime(mime) ? "audio" : "file");

export const isImageMime = (mime) => /^image\/(png|jpeg|webp)$/.test(String(mime ?? ""));

export function fileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < MB) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / MB).toFixed(1)} MB`;
}

// Returns an error message, or null when the file can be sent.
export function checkChatFile({ name, size }) {
  const type = chatContentType(name);
  if (!type) return `That file type is not allowed. ${CHAT_FILE_HINT}`;
  if (!Number.isFinite(size) || size <= 0) return "That file is empty";
  if (size > (isVideoMime(type) ? CHAT_MAX_VIDEO_BYTES : CHAT_MAX_BYTES)) return `That file is too large. ${CHAT_FILE_HINT}`;
  return null;
}
