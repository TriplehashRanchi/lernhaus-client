import { cleanCode } from "@/lib/affiliate-meta";
import { cleanQuestions, problems } from "@/lib/assignment-meta";
import { EMAIL_KINDS } from "@/lib/automation-meta";
import { isDesign, templateSchema } from "@/lib/certificate-text";
import { cleanChannelFields, cleanLink, cleanName } from "@/lib/channels";
import { couponCodeSchema } from "@/lib/coupons";
import { isDripType } from "@/lib/drip";
import { CALL_OUTCOMES, LEAD_STATUSES, MAX_TAGS, cleanTag } from "@/lib/lead-meta";
import { slugFormat } from "@/lib/slug";
import { IMPORTED_KIND, WHATSAPP_EVENTS, cleanWhatsappTemplate } from "@/lib/whatsapp-meta";
import { cleanMeetingUrl } from "@/lib/workshop-meta";
import { cleanSocialLinks } from "@/lib/storefront";
import { cleanSections } from "@/lib/storefront-sections";
import { LESSON_TYPES } from "./seed-catalog.js";
import { checkUniqueNames } from "./seed-tools.js";

// Checks content.js without touching the database, so a typo stops a reset before it deletes anything and yesterday's
// school stays as it was. It finds what the seed itself would stop at half way: names used twice, unknown lesson
// types, drip types and statuses, bad slugs, prices, coupon and affiliate codes, links and certificate texts, and
// names of courses, offers, lessons and people that are not in the file. Throws an Error whose message starts with
// "content.js:" (shown to the owner as it is).
export function checkContent(content) {
  const fail = (message) => {
    throw new Error(`content.js: ${message}`);
  };
  checkUniqueNames(content);

  const slug = (what, value) => {
    const parsed = slugFormat.safeParse(value);
    if (!parsed.success || parsed.data !== value) fail(`${what} slug "${value}" is not valid (use lower case letters, digits and single dashes, 3 to 30 of them)`);
  };
  const unique = (what, values) => {
    const seen = new Set();
    for (const v of values) {
      if (seen.has(v)) fail(`the ${what} "${v}" is used twice`);
      seen.add(v);
    }
  };
  const mustHave = (set, key, what) => {
    if (!set.has(key)) fail(`there is no ${what} "${key}"`);
  };

  // The school.
  slug("the school's", content.school.slug);
  const badLinks = Object.keys(cleanSocialLinks(content.school.socialLinks ?? {}).errors);
  if (badLinks.length) fail(`the school's ${badLinks.join(", ")} link is not valid`);

  // Courses and their lessons.
  for (const c of content.courses) {
    slug("course", c.slug);
    if (!isDripType(c.dripType)) fail(`course "${c.slug}" has an unknown dripType "${c.dripType}"`);
    if (!["PUBLISHED", "DRAFT"].includes(c.status)) fail(`course "${c.slug}" must be PUBLISHED or DRAFT`);
    for (const lesson of c.sections.flatMap((s) => s.lessons)) {
      if (!LESSON_TYPES.includes(lesson.type)) fail(`lesson "${lesson.title}" has an unknown type "${lesson.type}"`);
    }
  }
  unique("course slug", content.courses.map((c) => c.slug));
  const courses = new Set(content.courses.map((c) => c.slug));
  const lessons = new Set(content.courses.flatMap((c) => c.sections.flatMap((s) => s.lessons.map((l) => l.title))));

  // Offers, coupons, certificates and the storefront.
  for (const o of content.offers) {
    slug("offer", o.slug);
    if (o.type !== "FREE" && o.type !== "ONE_TIME") fail(`offer "${o.slug}" must be ONE_TIME or FREE`);
    if (o.type === "ONE_TIME" && !(Math.round(Number(o.price) * 100) >= 100)) fail(`offer "${o.slug}" needs a price of at least 1 rupee`);
    for (const course of o.courses) mustHave(courses, course, "course");
  }
  unique("offer slug", content.offers.map((o) => o.slug));
  const offers = new Set(content.offers.map((o) => o.slug));

  for (const c of content.coupons) {
    if (!couponCodeSchema.safeParse(c.code).success) fail(`coupon code "${c.code}" is not valid`);
    if (c.offers !== "all") for (const offer of c.offers) mustHave(offers, offer, "offer");
  }
  unique("coupon code", content.coupons.map((c) => String(c.code).trim().toUpperCase()));

  for (const t of content.certificates) {
    mustHave(courses, t.course, "course");
    const text = templateSchema.safeParse({ title: t.title, body: t.body });
    if (!text.success) fail(`the certificate for "${t.course}": ${text.error.issues[0].message}`);
    if (!isDesign(t.design)) fail(`the certificate for "${t.course}" has an unknown design "${t.design}"`);
  }

  const sections = content.storefront.sections.map((s) => {
    for (const offer of s.offers ?? []) mustHave(offers, offer, "offer");
    return { ...s, offerIds: s.offers ?? [] };
  });
  const storefront = cleanSections(sections, [...offers]);
  if (storefront.error) fail(`storefront: ${storefront.error}`);

  // The demo student.
  for (const buy of content.demoStudent?.buys ?? []) mustHave(offers, buy.offer, "offer");
  for (const course of Object.keys(content.demoStudent?.lessonsDone ?? {})) mustHave(courses, course, "course");
  if (content.demoStudent?.finishes) mustHave(courses, content.demoStudent.finishes, "course");

  // People named in the file: "creator", "demo student" or someone in the students list.
  const people = new Set(["creator", "demo student", ...content.students]);
  const person = (name, where) => {
    if (!people.has(name)) fail(`${where}: "${name}" is not in the students list`);
  };

  // The community.
  const community = content.community ?? {};
  const posts = [...(community.feed ?? []), ...(community.groups ?? []).flatMap((g) => g.channels.flatMap((c) => c.posts ?? []))];
  for (const post of posts) for (const comment of post.comments ?? []) person(comment.from, "community");
  for (const g of community.groups ?? []) {
    const name = cleanName(g.name, "group name");
    if (name.error) fail(`channel group "${g.name}": ${name.error}`);
    for (const c of g.channels) {
      const posts = c.posts ?? [];
      const chat = c.messages ?? [];
      const fields = cleanChannelFields({ name: c.name, emoji: c.emoji, visibility: "VISIBLE", feedOn: posts.length > 0, messagesOn: chat.length > 0 });
      if (fields.error) fail(`channel "${c.name}": ${fields.error}`);
      for (const m of chat) person(m.from, `channel "${c.name}"`);
    }
  }
  for (const l of community.links ?? []) {
    const link = cleanLink(l);
    if (link.error) fail(`community link "${l.title}": ${link.error}`);
  }
  for (const c of community.conversations ?? []) person(c.with, "conversations");

  // Questions, points, automatic emails and affiliates.
  for (const q of content.questions ?? []) {
    mustHave(lessons, q.lesson, "lesson titled");
    person(q.from, "questions");
  }
  for (const c of content.lessonComments ?? []) {
    mustHave(lessons, c.lesson, "lesson titled");
    for (const entry of [c, ...(c.replies ?? [])]) person(entry.from, "lessonComments");
  }
  for (const l of content.courses.flatMap((c) => c.sections.flatMap((s) => s.lessons))) {
    if (l.type !== "ASSIGNMENT") continue;
    const wrong = problems(cleanQuestions(l.assignment?.questions));
    if (wrong) fail(`assignment "${l.title}": ${wrong}`);
    for (const s of l.assignment.submissions ?? []) person(s.from, "submissions");
  }
  for (const m of content.gamification?.manualPoints ?? []) person(m.student, "manualPoints");
  for (const kind of content.automations?.enabled ?? []) {
    if (!EMAIL_KINDS.includes(kind)) fail(`unknown automatic email "${kind}"`);
  }
  for (const a of content.affiliates ?? []) {
    if (!cleanCode(a.code)) fail(`affiliate code "${a.code}" must be 4 to 20 capital letters or digits`);
    person(a.student, "affiliates");
  }
  unique("affiliate code", (content.affiliates ?? []).map((a) => cleanCode(a.code)));
  unique("affiliate", (content.affiliates ?? []).map((a) => a.student));

  // Leads.
  const leads = content.leads ?? [];
  for (const l of leads) {
    if (!l.name || !/^[a-z0-9.]+$/.test(l.email ?? "")) fail(`lead "${l.name}": the email must be lower-case letters, digits and dots`);
    if (!/^\d{10}$/.test(l.phone ?? "")) fail(`lead "${l.name}": the phone must be 10 digits`);
    if (!LEAD_STATUSES.some((s) => s.key === l.status)) fail(`lead "${l.name}": unknown status "${l.status}"`);
    if ((l.tags ?? []).length > MAX_TAGS || (l.tags ?? []).some((t) => cleanTag(t) !== t || !t)) fail(`lead "${l.name}": tags must be short text, up to ${MAX_TAGS}`);
    for (const c of l.calls ?? []) if (!CALL_OUTCOMES.some((o) => o.key === c.outcome)) fail(`lead "${l.name}": unknown call outcome "${c.outcome}"`);
  }
  unique("lead email", leads.map((l) => l.email));
  unique("lead phone", leads.map((l) => l.phone));

  // Workshops.
  for (const w of content.workshops ?? []) {
    if (!w.title) fail("a workshop has no title");
    if (!w.offers?.length) fail(`workshop "${w.title}" needs at least one offer`);
    for (const offer of w.offers) mustHave(offers, offer, "offer");
    if (w.upsell) mustHave(offers, w.upsell, "offer");
    if (!/^\d{2}:\d{2}$/.test(w.time ?? "")) fail(`workshop "${w.title}": time must be like "19:00"`);
    if (!(w.durationMin > 0)) fail(`workshop "${w.title}" needs a durationMin`);
    if (typeof w.startsInDays !== "number") fail(`workshop "${w.title}" needs startsInDays`);
    if (w.recurrence && !["DAILY", "WEEKLY"].includes(w.recurrence.frequency)) fail(`workshop "${w.title}": recurrence must be DAILY or WEEKLY`);
    if (cleanMeetingUrl(w.meetingUrl).error) fail(`workshop "${w.title}": the meeting link is not valid`);
  }

  // WhatsApp.
  const whatsapp = content.whatsapp;
  if (whatsapp) {
    const names = [];
    for (const t of whatsapp.templates ?? []) {
      names.push(t.name);
      if (!["APPROVED", "PENDING", "REJECTED"].includes(t.status)) fail(`WhatsApp template "${t.name}": unknown status "${t.status}"`);
      if (t.kind !== IMPORTED_KIND) {
        const clean = cleanWhatsappTemplate({ kind: t.kind, name: t.name, category: t.category, body: t.body, buttonText: t.buttonText, buttonUrl: t.buttonUrl });
        if (clean.error) fail(`WhatsApp template "${t.name}": ${Object.values(clean.fieldErrors ?? {})[0] ?? clean.error}`);
      }
    }
    unique("WhatsApp template name", names);
    for (const kind of [...(whatsapp.enabled ?? []), ...Object.keys(whatsapp.sent ?? {})]) {
      if (!WHATSAPP_EVENTS[kind]) fail(`unknown WhatsApp event "${kind}"`);
    }
    for (const kind of whatsapp.enabled ?? []) {
      if (!(whatsapp.templates ?? []).some((t) => t.kind === kind && t.status === "APPROVED")) fail(`WhatsApp event "${kind}" is on but has no APPROVED template`);
    }
  }
}
