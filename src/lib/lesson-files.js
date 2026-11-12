// Files attached to lessons (audio, images, PDFs) live in the private "course-files"
// bucket. Creators upload straight to Storage with a signed upload URL, and students get
// short-lived signed download URLs from the server after an enrollment check.

export const LESSON_FILE_BUCKET = "course-files";
const MB = 1024 * 1024;

export const FILE_KINDS = {
  AUDIO: {
    label: "Audio",
    accept: "audio/mpeg,audio/mp4,audio/x-m4a,audio/aac,audio/wav,audio/x-wav,audio/ogg,.mp3,.m4a,.aac,.wav,.ogg",
    mimes: ["audio/mpeg", "audio/mp4", "audio/x-m4a", "audio/aac", "audio/wav", "audio/x-wav", "audio/ogg"],
    maxBytes: 50 * MB,
    hint: "MP3, M4A, AAC, WAV or OGG, up to 50 MB.",
  },
  IMAGE: {
    label: "Image",
    accept: "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp",
    mimes: ["image/jpeg", "image/png", "image/webp"],
    maxBytes: 10 * MB,
    hint: "JPG, PNG or WebP, up to 10 MB.",
  },
  PDF: {
    label: "PDF",
    accept: "application/pdf,.pdf",
    mimes: ["application/pdf"],
    maxBytes: 25 * MB,
    hint: "PDF documents up to 25 MB.",
  },
};

export const isFileKind = (kind) => Object.hasOwn(FILE_KINDS, kind);

// Returns an error message, or null when the file is acceptable for that kind.
export function checkLessonFile(kind, { size, mime }) {
  const rules = FILE_KINDS[kind];
  if (!rules) return "Unknown file type";
  if (!rules.mimes.includes(mime)) return `That file type is not allowed. ${rules.hint}`;
  if (!Number.isFinite(size) || size <= 0) return "That file is empty";
  if (size > rules.maxBytes) return `That file is too large. ${rules.hint}`;
  return null;
}

// Keeps the original name readable but safe to use inside a storage path.
export function safeFileName(name) {
  const base = String(name ?? "file")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/^[-.]+|-+$/g, "")
    .slice(-80);
  return base || "file";
}

export function formatBytes(bytes) {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
