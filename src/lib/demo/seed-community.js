import { grade, passes } from "@/lib/assignment-meta";
import { db } from "@/lib/db";
import { cleanChannelFields, cleanLink, cleanName } from "@/lib/channels";
import { textToHtml } from "@/lib/qna";
import { DAY, HOUR, MINUTE, ago, earliest, later, makeId, mustFind, publicPicture } from "./seed-tools.js";

// The demo school's community: the main feed and channel posts with likes, views and comments, channel chats, links
// and private conversations, and the questions asked under lessons.

const soon = (now) => ago(now, 10 * MINUTE);
const notAfter = (date, now) => earliest(date, soon(now));

// One post with its pictures, comments, likes and views. Likers and viewers are taken from the students in turn,
// starting at a different one for each post.
function buildPost(p, { creatorId, channelId, index, students, person, now, out }) {
  const at = ago(now, p.daysAgo * DAY + 2 * HOUR);
  const post = { id: makeId(), creatorId, channelId, body: p.body, pinned: Boolean(p.pinned), publishAt: at, createdAt: at, audienceAll: true };
  out.posts.push(post);
  (p.images ?? []).map(publicPicture).filter(Boolean).forEach((url, position) => out.images.push({ id: makeId(), postId: post.id, url, position }));

  const viewers = new Set();
  (p.comments ?? []).forEach((c, i) => {
    const userId = person(c.from, "content.js: community");
    const comment = { id: makeId(), postId: post.id, userId, body: c.text, createdAt: notAfter(later(at, (i + 1) * 3 * HOUR), now) };
    out.comments.push(comment);
    if (c.from !== "creator") {
      out.activity.comments.push({ userId, postId: post.id, commentId: comment.id, at: comment.createdAt });
      viewers.add(userId);
    }
  });
  const start = (index * 11) % students.length;
  const turn = (k) => students[(start + k) % students.length].id;
  for (let k = 0; k < Math.min(p.likes ?? 0, students.length); k++) {
    const like = { postId: post.id, userId: turn(k), createdAt: notAfter(later(at, (k + 1) * 37 * MINUTE), now) };
    out.likes.push(like);
    out.activity.likes.push({ userId: like.userId, postId: post.id, at: like.createdAt });
    viewers.add(like.userId);
  }
  for (let k = 0; k < Math.min(p.views ?? 0, students.length); k++) viewers.add(turn(k));
  [...viewers].forEach((userId, k) => out.views.push({ postId: post.id, userId, createdAt: notAfter(later(at, (k + 1) * 20 * MINUTE), now) }));
}

// The chat of a channel or a conversation, oldest first. Each person has read up to their own last message, so the
// messages written after it show as unread for them.
function buildMessages(list, { firstAt, gap, where, person, now }) {
  const messages = list.map((m, i) => ({ id: makeId(), ...where, userId: person(m.from), body: m.text, createdAt: notAfter(later(firstAt, i * gap), now) }));
  const reads = new Map();
  for (const m of messages) reads.set(m.userId, m.createdAt);
  return { messages, reads: [...reads].map(([userId, lastReadAt]) => ({ ...where, userId, lastReadAt })) };
}

export async function seedCommunity({ creatorId, content, students, person, now }) {
  const out = { posts: [], images: [], comments: [], likes: [], views: [], activity: { likes: [], comments: [] } };
  const community = content.community;
  let index = 0;
  for (const p of community.feed ?? []) buildPost(p, { creatorId, channelId: null, index: index++, students, person, now, out });

  const groups = [];
  const channels = [];
  const messages = [];
  const channelReads = [];
  (community.groups ?? []).forEach((g, groupPosition) => {
    const name = cleanName(g.name, "group name");
    if (name.error) throw new Error(`content.js: channel group "${g.name}": ${name.error}`);
    const group = { id: makeId(), creatorId, name: name.value, position: groupPosition };
    groups.push(group);
    g.channels.forEach((c, position) => {
      const posts = c.posts ?? [];
      const chat = c.messages ?? [];
      const fields = cleanChannelFields({ name: c.name, emoji: c.emoji, visibility: "VISIBLE", feedOn: posts.length > 0, messagesOn: chat.length > 0, studentsCanWrite: c.studentsCanWrite ?? true });
      if (fields.error) throw new Error(`content.js: channel "${c.name}": ${fields.error}`);
      const channel = { id: makeId(), creatorId, groupId: group.id, position, audienceAll: true, createdAt: ago(now, 80 * DAY), ...fields.value };
      channels.push(channel);
      for (const p of posts) buildPost(p, { creatorId, channelId: channel.id, index: index++, students, person, now, out });
      const firstAt = ago(now, chat.length * 3 * HOUR + 30 * MINUTE);
      const room = buildMessages(chat, { firstAt, gap: 3 * HOUR, where: { channelId: channel.id }, person: (n) => person(n, `content.js: channel "${c.name}"`), now });
      messages.push(...room.messages);
      channelReads.push(...room.reads);
    });
  });

  const links = (community.links ?? []).map((l, position) => {
    const link = cleanLink(l);
    if (link.error) throw new Error(`content.js: community link "${l.title}": ${link.error}`);
    return { id: makeId(), creatorId, position, ...link.value };
  });

  const conversations = [];
  const conversationReads = [];
  for (const c of community.conversations ?? []) {
    const studentId = person(c.with, "content.js: conversations");
    const conversation = { id: makeId(), creatorId, studentId, createdAt: ago(now, c.daysAgo * DAY) };
    const who = (from) => (from === "creator" ? person("creator") : studentId);
    const room = buildMessages(c.messages, { firstAt: conversation.createdAt, gap: 20 * MINUTE, where: { conversationId: conversation.id }, person: who, now });
    conversations.push({ ...conversation, lastMessageAt: room.messages.at(-1)?.createdAt ?? conversation.createdAt });
    messages.push(...room.messages);
    conversationReads.push(...room.reads);
  }

  await db.post.createMany({ data: out.posts.filter((p) => !p.channelId) });
  if (groups.length) await db.channelGroup.createMany({ data: groups });
  if (channels.length) await db.channel.createMany({ data: channels });
  await db.post.createMany({ data: out.posts.filter((p) => p.channelId) });
  if (out.images.length) await db.postImage.createMany({ data: out.images });
  if (out.comments.length) await db.postComment.createMany({ data: out.comments });
  if (out.likes.length) await db.postLike.createMany({ data: out.likes });
  if (out.views.length) await db.postView.createMany({ data: out.views });
  if (links.length) await db.communityLink.createMany({ data: links });
  if (conversations.length) await db.conversation.createMany({ data: conversations });
  if (messages.length) await db.chatMessage.createMany({ data: messages });
  if (channelReads.length) await db.channelRead.createMany({ data: channelReads });
  if (conversationReads.length) await db.conversationRead.createMany({ data: conversationReads });
  return out.activity;
}

// Questions under lessons, with replies from the creator or the person who asked. Only someone enrolled in the course
// can ask; if the person named in content.js did not buy it, the first student who did asks instead.
export async function seedQuestions({ content, catalog, enrollments, person, now }) {
  const lessons = new Map();
  for (const course of catalog.courses) course.lessonTitles.forEach((title, i) => lessons.set(title, { id: course.lessonIds[i], courseId: course.id }));
  const enrolled = new Set(enrollments.map((e) => `${e.userId}:${e.courseId}`));
  const questions = [];
  const replies = [];
  for (const q of content.questions ?? []) {
    const lesson = mustFind(lessons, q.lesson, "lesson titled");
    let asker = person(q.from, "content.js: questions");
    if (!enrolled.has(`${asker}:${lesson.courseId}`)) {
      asker = enrollments.find((e) => e.courseId === lesson.courseId)?.userId;
      if (!asker) continue; // nobody has this course, so nobody could have asked
    }
    const at = ago(now, q.daysAgo * DAY);
    const question = { id: makeId(), lessonId: lesson.id, userId: asker, title: q.title, body: textToHtml(q.body), createdAt: at };
    questions.push(question);
    (q.replies ?? []).forEach((r, i) => {
      const fromCreator = r.from === "creator";
      replies.push({ id: makeId(), questionId: question.id, userId: fromCreator ? person("creator") : asker, body: textToHtml(r.text), fromCreator, createdAt: notAfter(later(at, (i + 1) * 5 * HOUR), now) });
    });
  }
  if (questions.length) await db.lessonQuestion.createMany({ data: questions });
  if (replies.length) await db.lessonReply.createMany({ data: replies });
}

// Comments under lessons, with replies. Only the creator or someone enrolled in the course can write; if the person
// named in content.js did not buy it, a student who did writes instead.
export async function seedLessonComments({ content, catalog, enrollments, person, now }) {
  const lessons = new Map();
  for (const course of catalog.courses) course.lessonTitles.forEach((title, i) => lessons.set(title, { id: course.lessonIds[i], courseId: course.id }));
  const rows = [];
  for (const [n, c] of (content.lessonComments ?? []).entries()) {
    const lesson = mustFind(lessons, c.lesson, "lesson titled");
    const students = enrollments.filter((e) => e.courseId === lesson.courseId).map((e) => e.userId);
    if (!students.length) continue; // nobody has this course, so nobody could have commented
    const writer = (name) => {
      const id = person(name, "content.js: lessonComments");
      return name === "creator" || students.includes(id) ? id : students[n % students.length];
    };
    const at = ago(now, c.daysAgo * DAY);
    const id = makeId();
    const base = { lessonId: lesson.id };
    rows.push({ ...base, id, userId: writer(c.from), body: c.text, fromCreator: c.from === "creator", unread: Boolean(c.unread), createdAt: at });
    (c.replies ?? []).forEach((r, i) => {
      rows.push({ ...base, id: makeId(), parentId: id, userId: writer(r.from), body: r.text, fromCreator: r.from === "creator", unread: false, createdAt: notAfter(later(at, (i + 1) * 3 * HOUR), now) });
    });
  }
  // Threads first, so every reply finds the comment it belongs to.
  if (rows.length) await db.lessonComment.createMany({ data: rows.filter((r) => !r.parentId) });
  if (rows.some((r) => r.parentId)) await db.lessonComment.createMany({ data: rows.filter((r) => r.parentId) });
}

// Sample students' hand-ins for the demo's assignments: one still waiting to be marked and one already marked, so the
// creator's Assignments tab has something to open.
export async function seedSubmissions({ content, catalog, enrollments, person, now }) {
  const lessons = new Map();
  for (const course of catalog.courses) course.lessonTitles.forEach((title, i) => lessons.set(title, { id: course.lessonIds[i], courseId: course.id }));
  const samples = content.courses.flatMap((c) => c.sections.flatMap((s) => s.lessons)).filter((l) => l.assignment?.submissions?.length);
  for (const sample of samples) {
    const lesson = mustFind(lessons, sample.title, "lesson titled");
    const saved = await db.assignment.findUnique({ where: { lessonId: lesson.id } });
    const students = enrollments.filter((e) => e.courseId === lesson.courseId).map((e) => e.userId);
    const used = new Set();
    for (const s of sample.assignment.submissions) {
      let userId = person(s.from, "content.js: submissions");
      if (!students.includes(userId) || used.has(userId)) userId = students.find((id) => !used.has(id));
      if (!userId) break; // not enough students have this course
      used.add(userId);

      const answers = {};
      saved.questions.forEach((q, i) => {
        answers[q.id] = q.type === "subjective" ? s.answers[i] : s.answers[i].map((n) => q.options[n].id);
      });
      const graded = grade(saved.questions, answers);
      const marked = s.marks !== undefined;
      if (marked) for (const q of saved.questions) if (q.type === "subjective") graded.marks[q.id] = s.marks;
      const score = graded.score + (marked ? s.marks : 0);
      const status = graded.waiting && !marked ? "REVIEW" : passes(score, graded.total, saved.passPercent) ? "PASSED" : "FAILED";
      const at = ago(now, s.daysAgo * DAY);
      await db.assignmentAttempt.create({
        data: { id: makeId(), lessonId: lesson.id, userId, status, questions: saved.questions, answers, marks: graded.marks, score, total: graded.total, passPercent: saved.passPercent, feedback: s.feedback ?? null, startedAt: ago(at, 6 * MINUTE), submittedAt: at },
      });
    }
  }
}
