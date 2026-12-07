"use server";

import { mySchool, requireUser } from "@/lib/auth";
import { courseSubmissions, openSubmission, reviewSubmission, saveAssignment, startAssignment, startAttempt, studentAssignment, submitAttempt } from "@/lib/assignments";
import { rateLimit, waitText } from "@/lib/rate-limit";
import { hasModule } from "@/lib/team";

// lib/assignments.js decides who may do what; every action starts by finding out who is signed in.

const signedIn = () => requireUser("/learn");

// The school the signed-in person runs courses for, or null.
async function courseSchool() {
  const user = await signedIn();
  const school = await mySchool(user.id, user.email);
  return school && hasModule(school.member, "courses") ? school : null;
}

const NO_SCHOOL = { error: "This course no longer exists." };

export async function createAssignment(lessonId) {
  const school = await courseSchool();
  return school ? startAssignment({ creatorId: school.creator.id, lessonId }) : NO_SCHOOL;
}

export async function saveAssignmentAction(lessonId, input, publish) {
  const school = await courseSchool();
  if (!school) return NO_SCHOOL;
  return saveAssignment({ creatorId: school.creator.id, lessonId, input, publish: typeof publish === "boolean" ? publish : undefined });
}

export async function loadSubmissions(courseId, page) {
  const school = await courseSchool();
  return school ? courseSubmissions({ creatorId: school.creator.id, courseId, page }) : NO_SCHOOL;
}

export async function loadSubmission(attemptId) {
  const school = await courseSchool();
  return school ? openSubmission({ creatorId: school.creator.id, attemptId }) : NO_SCHOOL;
}

export async function saveReview(attemptId, marks, feedback) {
  const school = await courseSchool();
  return school ? reviewSubmission({ creatorId: school.creator.id, attemptId, marks, feedback }) : NO_SCHOOL;
}

export async function loadAssignment(lessonId) {
  const user = await signedIn();
  return studentAssignment({ userId: user.id, lessonId });
}

export async function beginAssignment(lessonId) {
  const user = await signedIn();
  const gate = await rateLimit({ key: `assignment:${user.id}`, max: 60, windowSeconds: 60 * 60 });
  if (!gate.ok) return { error: `Too many tries. Please wait ${waitText(gate.retryAfter)}.` };
  return startAttempt({ userId: user.id, lessonId });
}

export async function handInAssignment(attemptId, answers) {
  const user = await signedIn();
  return submitAttempt({ userId: user.id, attemptId, answers });
}
