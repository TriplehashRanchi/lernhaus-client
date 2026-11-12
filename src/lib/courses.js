import { z } from "zod";
import { plainTextLength } from "@/lib/rich-text";

export const COURSE_TITLE_MAX = 100;
export const SECTION_TITLE_MAX = 100;
export const LESSON_TITLE_MAX = 150;
export const LESSON_TEXT_MAX = 100000;

export const courseTitleSchema = z
  .string()
  .trim()
  .min(1, "Enter a title")
  .max(COURSE_TITLE_MAX, `Use ${COURSE_TITLE_MAX} characters or fewer`);

export const sectionTitleSchema = z
  .string()
  .trim()
  .min(1, "Enter a section name")
  .max(SECTION_TITLE_MAX, `Use ${SECTION_TITLE_MAX} characters or fewer`);

export const lessonTitleSchema = z
  .string()
  .trim()
  .min(1, "Enter a lesson title")
  .max(LESSON_TITLE_MAX, `Use ${LESSON_TITLE_MAX} characters or fewer`);

// Hours and minutes from the form -> total minutes (or null when both are empty).
export function toMinutes(hours, minutes) {
  const h = String(hours ?? "").trim();
  const m = String(minutes ?? "").trim();
  if (h === "" && m === "") return { value: null };
  if (!/^\d{0,3}$/.test(h) || !/^\d{0,3}$/.test(m)) return { error: "Use whole numbers for the duration" };
  const total = (h ? parseInt(h, 10) : 0) * 60 + (m ? parseInt(m, 10) : 0);
  if (total > 60 * 999) return { error: "That duration is too long" };
  return { value: total === 0 ? null : total };
}

export function formatDuration(totalMinutes) {
  if (!totalMinutes) return "";
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return [h ? `${h} hr` : "", m ? `${m} min` : ""].filter(Boolean).join(" ");
}

// Reasons a course cannot be published yet. `course.modules[].lessons` and
// `course.offerItems` must be loaded.
export function courseBlockers(course) {
  const out = [];
  if (!course.title?.trim()) out.push("Add a title");
  if (plainTextLength(course.description) === 0) out.push("Add a description in the Information tab");
  const lessons = course.modules.reduce((n, m) => n + m.lessons.length, 0);
  if (lessons === 0) out.push("Add at least one lesson");
  if (course.offerItems.length === 0) out.push("Link the course to at least one offer");
  return out;
}
