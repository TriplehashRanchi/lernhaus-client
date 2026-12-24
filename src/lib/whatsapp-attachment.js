import { randomUUID } from "node:crypto";
import { publicBase, putPublic } from "@/lib/r2";
import { ATTACHMENTS } from "@/lib/whatsapp-meta";

// The file a WhatsApp template can carry above its text. It is kept in the public file storage, because
// WhatsApp fetches it from its link for every message.

// What the file really is, from its first bytes (not from what the browser says).
function sniff(buf) {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { type: "IMAGE", mime: "image/jpeg", ext: "jpg" };
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { type: "IMAGE", mime: "image/png", ext: "png" };
  if (buf.length > 5 && buf.subarray(0, 5).toString("ascii") === "%PDF-") return { type: "DOCUMENT", mime: "application/pdf", ext: "pdf" };
  if (buf.length > 12 && buf.subarray(4, 8).toString("ascii") === "ftyp") return { type: "VIDEO", mime: "video/mp4", ext: "mp4" };
  return null;
}

// The folder a school's attachments live in. A template may only point at a file in its own school's folder.
export const attachmentFolder = (creatorId) => `${publicBase()}/whatsapp/${creatorId}/`;

// Checks an uploaded file against the chosen kind and stores it. Returns { url, name } or { error }.
export async function saveAttachment(creatorId, type, file, put = putPublic) {
  const rule = ATTACHMENTS[type];
  if (!rule) return { error: "Choose an attachment type." };
  if (!file || typeof file === "string" || file.size === 0) return { error: "Choose a file." };
  if (file.size > rule.maxMb * 1024 * 1024) return { error: `${rule.label}: the file must be ${rule.maxMb} MB or smaller.` };
  const buffer = Buffer.from(await file.arrayBuffer());
  const kind = sniff(buffer);
  if (kind?.type !== type) return { error: `Use ${rule.formats}.` };
  const url = await put(`whatsapp/${creatorId}/${randomUUID()}.${kind.ext}`, buffer, kind.mime);
  const name = String(file.name ?? "").replace(/[\r\n\t]+/g, " ").trim().slice(0, 200) || `file.${kind.ext}`;
  return { url, name };
}

// The size of a PNG or JPEG, read from its header. null when it cannot be read.
export function imageSize(buf) {
  if (buf.length > 24 && buf.subarray(1, 4).toString("ascii") === "PNG") return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) return null;
    const marker = buf[i + 1];
    // The start-of-frame markers hold the size (not C4, C8 or CC).
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    i += 2 + buf.readUInt16BE(i + 2);
  }
  return null;
}

// The picture of the WhatsApp business profile: a JPEG or PNG, up to 5 MB, square and at least 640 pixels.
// Returns { url } or { error }.
export async function saveProfilePicture(creatorId, file, put = putPublic) {
  if (!file || typeof file === "string" || file.size === 0) return { error: "Choose a picture." };
  if (file.size > 5 * 1024 * 1024) return { error: "The picture must be 5 MB or smaller." };
  const buffer = Buffer.from(await file.arrayBuffer());
  const kind = sniff(buffer);
  if (kind?.type !== "IMAGE") return { error: "Use a JPG or PNG picture." };
  const size = imageSize(buffer);
  if (!size) return { error: "This picture could not be read. Try another one." };
  if (size.width < 640 || size.height < 640) return { error: "The picture must be at least 640 x 640 pixels." };
  if (Math.abs(size.width / size.height - 1) > 0.02) return { error: "The picture must be square." };
  return { url: await put(`whatsapp/${creatorId}/profile-${randomUUID()}.${kind.ext}`, buffer, kind.mime) };
}
