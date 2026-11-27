// Names, limits and built-in icons for points, badges and the leaderboard. Nothing here touches the
// database, so the browser can use it too.

export const POINT_NAME_MAX = 6;
export const BADGE_NAME_MAX = 30;
export const POINTS_MAX = 10_000;
export const COMMENTS_PER_DAY = 5; // comments that earn points in one day

// The actions a creator sets a value for, in the order they are listed. `field` is the settings column.
export const POINT_ACTIONS = [
  { field: "dailyPoints", label: "Daily activity", help: "The first lesson, like or comment of the day" },
  { field: "likePoints", label: "Like a post", help: "Once for each post" },
  { field: "commentPoints", label: "Comment on a post", help: `Up to ${COMMENTS_PER_DAY} comments a day` },
  { field: "lessonPoints", label: "Finish a lesson", help: "Once for each lesson" },
  { field: "progressPoints", label: "Every 10% of a course", help: "At 10%, 20% and so on, up to 90%" },
  { field: "completionPoints", label: "Finish a course", help: "All lessons finished" },
];

export const DEFAULT_SETTINGS = {
  pointName: "XP",
  pointIcon: "star",
  showLeaderboard: true,
  dailyPoints: 5,
  likePoints: 1,
  commentPoints: 2,
  lessonPoints: 10,
  progressPoints: 5,
  completionPoints: 100,
};

export const POINT_ICONS = ["star", "bolt", "trophy", "flame", "gem", "coin"];

// Our own ready-made badges: a medal in the shades of one metal or stone, from the highlight to the
// deepest shadow.
export const BADGE_COLLECTION = [
  { id: "bronze", name: "Bronze", light: "#f8cfae", base: "#c9824f", dark: "#8f4f2a", deep: "#5e2f17" },
  { id: "silver", name: "Silver", light: "#ffffff", base: "#c3ccd8", dark: "#7f8b9c", deep: "#4b5563" },
  { id: "gold", name: "Gold", light: "#fff1b8", base: "#eab530", dark: "#b27a0b", deep: "#7a4d03" },
  { id: "emerald", name: "Emerald", light: "#c4f5d5", base: "#2fb36a", dark: "#157044", deep: "#0b4a2d" },
  { id: "sapphire", name: "Sapphire", light: "#cfe3ff", base: "#3b7be0", dark: "#1f4ca3", deep: "#12306b" },
  { id: "amethyst", name: "Amethyst", light: "#ead7ff", base: "#9b5de5", dark: "#6530a8", deep: "#431d73" },
  { id: "ruby", name: "Ruby", light: "#ffd0d8", base: "#e0405a", dark: "#a31d38", deep: "#6b0f23" },
  { id: "obsidian", name: "Obsidian", light: "#cbd2dd", base: "#4b5568", dark: "#272e3d", deep: "#0f131c" },
];

export const PERIODS = [
  { value: "all", label: "All time" },
  { value: "month", label: "This month" },
  { value: "week", label: "This week" },
];

export const periodFrom = (value) => (PERIODS.some((p) => p.value === value) ? value : "all");

// "Asha Kumari Rao" -> "Asha R." : how students see each other. Never an email address.
export function shortName(name) {
  const parts = String(name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Student";
  return parts.length === 1 ? parts[0] : `${parts[0]} ${parts.at(-1)[0].toUpperCase()}.`;
}
