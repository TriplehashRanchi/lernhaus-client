import { db } from "@/lib/db";
import { isAcademyOwnerEmail } from "@/lib/academy";
import { isAdminEmail } from "@/lib/admin-emails";
import { CODE_LENGTH } from "@/lib/code-length";
import { resolveBuyerAccount } from "@/lib/fulfil";
import { isAcademy } from "@/lib/site";
import { normalEmail } from "@/lib/team";

// The app-store review account. Apple and Google reviewers cannot read an emailed code, so one email signs in with a
// fixed code instead. The same email and code go on every customer's deployment, so the same details are given to the
// stores for every customer's app, and nothing is set up by hand: the first sign-in makes the account and gives it the
// courses. It is off unless both REVIEW_ACCOUNT_EMAIL and REVIEW_ACCOUNT_CODE (digits, as many as a normal code) are set.

// The fixed code when this is the review email, or null.
export function reviewCode(email) {
  const reviewEmail = normalEmail(process.env.REVIEW_ACCOUNT_EMAIL);
  const code = String(process.env.REVIEW_ACCOUNT_CODE ?? "").trim();
  if (!reviewEmail || code.length !== CODE_LENGTH || !/^\d+$/.test(code)) return null;
  return normalEmail(email) === reviewEmail ? code : null;
}

// Only ever a student: a fixed code must never open an admin, a school's owner or a team member (or someone invited to be one).
export async function isReviewStudent(email) {
  if (!reviewCode(email) || isAdminEmail(email) || isAcademyOwnerEmail(email)) return false;
  const mail = normalEmail(email);
  const [user, invite] = await Promise.all([
    db.user.findUnique({ where: { email: mail }, select: { creator: { select: { id: true } }, teamMembership: { select: { id: true } } } }),
    db.teamMember.findUnique({ where: { email: mail }, select: { id: true } }),
  ]);
  return !invite && !user?.creator && !user?.teamMembership;
}

// Called once the fixed code was right. Makes the account when there is none (also after a reviewer tested "Delete
// account"), and gives every published course it does not have yet: the academy's own, or on the marketplace only the
// demo school's, never a real creator's. No order is made, so it never counts as a sale, and no email is sent.
export async function prepareReviewStudent(email) {
  const { user } = await resolveBuyerAccount({ name: "App Review", email: normalEmail(email), phone: null });
  const courses = await db.course.findMany({ where: { status: "PUBLISHED", creator: { isDemo: !isAcademy() } }, select: { id: true } });
  await db.enrollment.createMany({ data: courses.map((c) => ({ userId: user.id, courseId: c.id })), skipDuplicates: true });
}
