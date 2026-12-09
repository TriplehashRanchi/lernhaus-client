export const TYPE_LABEL = { VIDEO: "Video", TEXT: "Reading", AUDIO: "Audio", PDF: "PDF", IMAGE: "Image", LINK: "Link", ASSIGNMENT: "Assignment", QUIZ: "Quiz" };

export function duration(sec) {
  if (!sec || sec < 1) return "";
  const m = Math.max(1, Math.round(sec / 60));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} hr ${m % 60} min`;
}

export function fileSize(bytes) {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
