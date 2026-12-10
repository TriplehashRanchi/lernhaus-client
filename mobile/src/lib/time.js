// "now", "8m", "3h", "5d", "8w", "4mo", "2y": how long ago, like the website's community.
export function timeAgo(date, now = new Date()) {
  const s = Math.max(0, Math.floor((now.getTime() - new Date(date).getTime()) / 1000));
  if (s < 60) return "now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d`;
  if (d < 84) return `${Math.floor(d / 7)}w`;
  if (d < 365) return `${Math.floor(d / 30)}mo`;
  return `${Math.floor(d / 365)}y`;
}
