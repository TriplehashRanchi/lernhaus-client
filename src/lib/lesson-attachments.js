// Extra files a creator attaches to a lesson (a workbook, project files, a template...). They are
// always downloaded, never opened inside the site, so only plain document, archive, image and audio
// types are allowed: nothing that a browser could run (html, svg, js) and nothing executable.

const MB = 1024 * 1024;

export const MAX_ATTACHMENTS = 10;
export const MAX_ATTACHMENT_BYTES = 100 * MB;

// extension -> the content type the file is stored with
const TYPES = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  csv: "text/csv",
  txt: "text/plain",
  rtf: "application/rtf",
  zip: "application/zip",
  epub: "application/epub+zip",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  wav: "audio/wav",
};

export const ATTACHMENT_ACCEPT = Object.keys(TYPES).map((e) => `.${e}`).join(",");
export const ATTACHMENT_HINT = `PDF, Word, Excel, PowerPoint, CSV, TXT, ZIP, EPUB, images or audio, up to ${MAX_ATTACHMENT_BYTES / MB} MB each.`;

export const attachmentExtension = (name) => {
  const m = /\.([A-Za-z0-9]{1,5})$/.exec(String(name ?? "").trim());
  return m ? m[1].toLowerCase() : "";
};

// The content type to store the file with, or null when the file type is not allowed.
export const attachmentContentType = (name) => TYPES[attachmentExtension(name)] ?? null;

// Returns an error message, or null when the file can be attached.
export function checkAttachment({ name, size }) {
  if (!attachmentContentType(name)) return `That file type is not allowed. ${ATTACHMENT_HINT}`;
  if (!Number.isFinite(size) || size <= 0) return "That file is empty";
  if (size > MAX_ATTACHMENT_BYTES) return `That file is too large. ${ATTACHMENT_HINT}`;
  return null;
}

// The name students see: no path, no control characters, a sensible length.
export function displayName(name) {
  const base = String(name ?? "file").split(/[\\/]/).pop().replace(/[\u0000-\u001f]/g, "").trim();
  return (base || "file").slice(-120);
}
