"use server";

import { mySchool, requireUser } from "@/lib/auth";
import { addComment, courseComments, listComments, markComments, openThread, removeComment } from "@/lib/comments";
import { rateLimit, waitText } from "@/lib/rate-limit";
import { hasModule } from "@/lib/team";

// Used by the student's lesson page and by the creator's course editor. lib/comments.js decides who may
// do what; every action starts by finding out who is signed in.

const signedIn = () => requireUser("/learn");

// The school the signed-in person runs courses for, or null.
async function courseSchool() {
  const user = await signedIn();
  const school = await mySchool(user.id, user.email);
  return school && hasModule(school.member, "courses") ? school : null;
}

export async function loadComments(lessonId, take) {
  const user = await signedIn();
  return listComments({ userId: user.id, lessonId, take });
}

export async function postComment({ lessonId, parentId, body }) {
  const user = await signedIn();
  const gate = await rateLimit({ key: `comment:${user.id}`, max: 60, windowSeconds: 60 * 60 });
  if (!gate.ok) return { error: `Too many comments. Try again in ${waitText(gate.retryAfter)}.` };
  return addComment({ userId: user.id, lessonId, parentId, body });
}

export async function deleteComment(commentId) {
  const user = await signedIn();
  return removeComment({ userId: user.id, commentId });
}

export async function loadCourseComments(courseId, options = {}) {
  const school = await courseSchool();
  if (!school) return { error: "This course no longer exists." };
  const { filter, search, from, to, page } = options;
  return courseComments({ creatorId: school.creator.id, courseId, filter, search, from, to, page });
}

export async function openComment(commentId) {
  const user = await signedIn();
  return openThread({ userId: user.id, commentId });
}

export async function setCommentsUnread(courseId, ids, unread) {
  const school = await courseSchool();
  if (!school) return { error: "This course no longer exists." };
  return markComments({ creatorId: school.creator.id, courseId, ids, unread });
}
