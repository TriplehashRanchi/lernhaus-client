import { randomBytes } from "node:crypto";
import { FILE_KINDS } from "@/lib/lesson-files";
import { publicUrl } from "@/lib/r2";
import { sampleFile } from "@/lib/demo/media";

// Small helpers shared by the parts of the demo seed (src/lib/demo/seed*.js).

export const MINUTE = 60 * 1000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

export const ago = (now, ms) => new Date(now.getTime() - ms);

// A text lesson from content.js as the course editor would have saved it. Blocks are separated by a blank line; a
// line starting "## " or "### " is a heading, lines starting "- " make a list, lines starting "1. ", "2. " a numbered
// list, and **bold** and *italic* work inside any of them. Everything else is a paragraph.
export function lessonTextHtml(text) {
  const escape = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const inline = (s) => escape(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\*(.+?)\*/g, "<em>$1</em>");
  const block = (lines) => {
    const heading = lines[0].match(/^(#{2,3}) (.+)$/);
    if (heading) {
      const tag = `h${heading[1].length}`;
      return `<${tag}>${inline(heading[2].trim())}</${tag}>${lines.length > 1 ? block(lines.slice(1)) : ""}`;
    }
    if (lines.every((l) => /^- /.test(l))) return `<ul>${lines.map((l) => `<li>${inline(l.slice(2))}</li>`).join("")}</ul>`;
    if (lines.every((l) => /^\d+\. /.test(l))) return `<ol>${lines.map((l) => `<li>${inline(l.replace(/^\d+\. /, ""))}</li>`).join("")}</ol>`;
    return `<p>${lines.map(inline).join("<br />")}</p>`;
  };
  const blocks = String(text ?? "")
    .replace(/\r\n?/g, "\n")
    .trim()
    .split(/\n{2,}/)
    .map((b) => b.split("\n").map((l) => l.trim()))
    .filter((lines) => lines.some(Boolean));
  return blocks.length ? blocks.map(block).join("") : null;
}
export const later = (date, ms) => new Date(new Date(date).getTime() + ms);
export const earliest = (...dates) => new Date(Math.min(...dates.map((d) => new Date(d).getTime())));

// The Indian calendar day of a moment, "YYYY-MM-DD", as the points and affiliate clicks count days.
export const istDay = (date) => new Date(new Date(date).getTime() + 5.5 * HOUR).toISOString().slice(0, 10);

// Ids for rows written in bulk (createMany does not return them). Shaped like the cuid ids Prisma makes.
let counter = 0;
export const makeId = () => `c${Date.now().toString(36)}${(counter++ % 1_679_616).toString(36).padStart(4, "0")}${randomBytes(6).toString("hex")}`;

// The same "random" numbers on every reset, so the demo looks the same each morning.
export function seededRandom(seed = 20261204) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffled(list, random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// `count` items spread evenly through `list` (so coupon uses or affiliate sales are not all in one week).
export function spreadPick(list, count) {
  const n = Math.min(count, list.length);
  return Array.from({ length: n }, (_, k) => list[Math.floor(((k + 0.5) * list.length) / n)]);
}

// `count` moments within the last `overDays` days, oldest first, with more of them recently (a growing school). Each
// one falls in its own slice of the period, so no week is left oddly empty.
export function recentMoments({ count, overDays, now, random }) {
  const span = overDays * DAY - 2 * HOUR;
  return Array.from({ length: count }, (_, i) => ago(now, HOUR + span * (1 - Math.sqrt((i + random()) / count)))).sort((a, b) => a - b);
}

// A public picture from the uploaded samples (for the school, courses, offers and posts), or null. Images are
// uploaded to both stores ("both"), so they also work as lesson images.
export function publicPicture(name) {
  const file = name ? sampleFile(name) : null;
  return file && ["public", "both"].includes(file.bucket) ? publicUrl(file.key) : null;
}

// A private sample file usable for a lesson of this kind (AUDIO, IMAGE, PDF), or for an attachment when no kind is
// given. Lessons and attachments are served from the private store, so a file only in the public store does not count.
export function privateFile(name, kind) {
  const file = name ? sampleFile(name) : null;
  if (!file || !["private", "both"].includes(file.bucket)) return null;
  if (kind && !FILE_KINDS[kind]?.mimes.includes(file.mime)) return null;
  return file;
}

// Stops a content file that uses a lesson title or a student name twice: questions would attach to the wrong lesson and
// two students would be merged into one. Called before anything is written.
export function checkUniqueNames(content) {
  const seen = new Set();
  for (const course of content.courses ?? []) {
    for (const section of course.sections ?? []) {
      for (const lesson of section.lessons ?? []) {
        if (seen.has(lesson.title)) throw new Error(`content.js: lesson title "${lesson.title}" is used twice`);
        seen.add(lesson.title);
      }
    }
  }
  const names = new Set();
  for (const name of content.students ?? []) {
    if (names.has(name)) throw new Error(`content.js: student name "${name}" is used twice`);
    names.add(name);
  }
}

// Finds people by the names used in content.js. "creator" and "demo student" are the two accounts; anyone else must be
// in the students list.
export function peopleFinder({ creatorUserId, demoUserId, students }) {
  const byName = new Map(students.map((s) => [s.name, s.id]));
  return (name, where = "content.js") => {
    if (name === "creator") return creatorUserId;
    if (name === "demo student") return demoUserId;
    const id = byName.get(name);
    if (!id) throw new Error(`${where}: "${name}" is not in the students list`);
    return id;
  };
}

// A thing named in content.js that must exist (a course or offer slug, a lesson title).
export function mustFind(map, key, what) {
  const found = map.get(key);
  if (!found) throw new Error(`content.js: there is no ${what} "${key}"`);
  return found;
}
