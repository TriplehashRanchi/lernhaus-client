import { z } from "zod";

// Community feed rules that need no database, so the screens in the browser can use them too.

export const POST_MAX = 3000;
export const COMMENT_MAX = 1000;
export const MAX_IMAGES = 4;
export const PAGE_SIZE = 20;
export const COMMENTS_PAGE = 50;

const text = (max) => z.string().trim().min(1, "Write something first").max(max, `Use ${max} characters or fewer`);
export const postTextSchema = text(POST_MAX);
export const commentTextSchema = text(COMMENT_MAX);
// A repost may have no caption of its own: the post inside it says enough.
export const repostCaptionSchema = z.string().trim().max(POST_MAX, `Use ${POST_MAX} characters or fewer`);

// "8w", "3d", "5m": how long ago, in the shortest useful unit.
export function timeAgo(date, now = new Date()) {
  const s = Math.max(0, Math.floor((now.getTime() - new Date(date).getTime()) / 1000));
  if (s < 60) return "now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d`;
  if (d < 84) return `${Math.floor(d / 7)}w`; // weeks up to about 12, like "8w"
  if (d < 365) return `${Math.floor(d / 30)}mo`;
  return `${Math.floor(d / 365)}y`;
}
