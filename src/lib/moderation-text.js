// The parts of reporting that the browser and the app also need (no database here). See lib/moderation.js.

export const REPORT_REASONS = [
  { id: "spam", label: "Spam or scam" },
  { id: "harassment", label: "Harassment or bullying" },
  { id: "hate", label: "Hate speech" },
  { id: "sexual", label: "Nudity or sexual content" },
  { id: "violence", label: "Violence or threats" },
  { id: "other", label: "Something else" },
];
export const REPORT_KINDS = ["POST", "COMMENT", "MESSAGE"];
export const DETAILS_MAX = 500;
