import { z } from "zod";

// Slugs that would clash with app routes or look official.
export const RESERVED_SLUGS = new Set([
  "admin", "api", "login", "signup", "logout", "auth", "dashboard", "learn",
  "onboarding", "settings", "c", "course", "courses", "terms", "privacy",
  "refund", "about", "help", "support", "contact", "pricing", "blog", "static",
  "assets", "public", "www", "app", "root", "null", "undefined", "new", "demo",
  "academy-demo", // the shared demo school (src/lib/demo/content.js)
]);

export function slugify(text) {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30)
    .replace(/-+$/g, "");
}

// Lowercase letters, numbers and hyphens; 3-30 characters.
export const slugFormat = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(
    z
      .string()
      .min(3, "Use at least 3 characters")
      .max(30, "Use 30 characters or fewer")
      .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        "Use lowercase letters, numbers and single hyphens (not at the start or end)"
      )
  );

const RESERVED_MESSAGE = "That name is reserved. Please choose another";

// The same, and not reserved.
export const slugSchema = slugFormat.refine((s) => !RESERVED_SLUGS.has(s), RESERVED_MESSAGE);

// For editing something that already has a link: keeping the current one is always allowed, even if it became
// reserved after it was taken (such as "demo"); only a change to a reserved name is refused.
export function slugSchemaKeeping(current) {
  return slugFormat.refine((s) => s === current || !RESERVED_SLUGS.has(s), RESERVED_MESSAGE);
}
