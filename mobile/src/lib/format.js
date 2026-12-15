export const TYPE_LABEL = { VIDEO: "Video", TEXT: "Reading", AUDIO: "Audio", PDF: "PDF", IMAGE: "Image", LINK: "Link", ASSIGNMENT: "Assignment", QUIZ: "Quiz" };

// The exact length, the same as on the website: "2hr 52min 50s", "1min 55s" or "14s".
export function duration(sec) {
  const total = Math.max(0, Math.round(sec ?? 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return [h && `${h}hr`, m && `${m}min`, s && `${s}s`].filter(Boolean).join(" ");
}

export function fileSize(bytes) {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
