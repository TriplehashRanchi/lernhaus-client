import { db } from "@/lib/db";
import { EMAIL_KINDS } from "@/lib/automation-meta";
import { setEnabled } from "@/lib/automations";
import { demoContent } from "@/lib/demo/content";
import { seedCatalog } from "./seed-catalog.js";
import { seedCommunity, seedLessonComments, seedQuestions, seedSubmissions } from "./seed-community.js";
import { seedLeads } from "./seed-leads.js";
import { seedLearning } from "./seed-learning.js";
import { seedGamification } from "./seed-points.js";
import { seedSales, seedStudents } from "./seed-sales.js";
import { seedWhatsapp } from "./seed-whatsapp.js";
import { seedWorkshops } from "./seed-workshops.js";
import { checkContent } from "./seed-check.js";
import { peopleFinder, seededRandom } from "./seed-tools.js";

export { schoolProfile } from "./seed-catalog.js";
export { checkContent } from "./seed-check.js";

// Builds the sample school of the shared demo from content.js, for a demo creator that has just been made (or emptied
// by a reset). Every row written belongs to `creatorId` or to a user on the demo domain (the sample students and the
// demo student), so the next reset can find and delete all of it. Nothing here makes a sign-in account, sends an email
// or touches real money: every order is a test-mode order without Razorpay ids.
//
// Dates are counted back from `now`, so the charts always show recent activity.
// Returns how much was made: { courses, students, orders }.
export async function seedDemoSchool({ creatorId, studentUserId, now = new Date(), content = demoContent }) {
  const creator = await db.creator.findUnique({ where: { id: creatorId }, select: { id: true, userId: true, isDemo: true } });
  if (!creator?.isDemo) throw new Error("seedDemoSchool only fills in the demo creator");
  checkContent(content);
  const random = seededRandom();

  const catalog = await seedCatalog({ creatorId, content, now });

  const students = await seedStudents({ content, now });
  if (content.demoStudent?.name) await db.user.update({ where: { id: studentUserId }, data: { name: content.demoStudent.name } });
  const demoStudent = await db.user.findUnique({ where: { id: studentUserId }, select: { id: true, name: true, email: true } });
  const person = peopleFinder({ creatorUserId: creator.userId, demoUserId: studentUserId, students });

  const { orders, enrollments } = await seedSales({ creatorId, content, catalog, students, demoStudent, person, now, random });

  const users = new Map([...students, demoStudent].map((u) => [u.id, u]));
  const finished = await seedLearning({ content, catalog, creatorName: content.school.displayName, enrollments, users, demoUserId: studentUserId, now, random });

  const activity = await seedCommunity({ creatorId, content, students, person, now });
  await seedQuestions({ content, catalog, enrollments, person, now });
  await seedLessonComments({ content, catalog, enrollments, person, now });
  await seedSubmissions({ content, catalog, enrollments, person, now });
  await seedGamification({ creatorId, content, catalog, finished, activity, enrollments, person, now });

  await seedLeads({ creatorId, creatorUserId: creator.userId, content, now });
  await seedWorkshops({ creatorId, content, catalog, now });
  await seedWhatsapp({ creatorId, content, now });

  // Automatic emails that are switched on (they never send anything: demo addresses are skipped).
  for (const kind of content.automations?.enabled ?? []) {
    if (!EMAIL_KINDS.includes(kind)) throw new Error(`content.js: unknown automatic email "${kind}"`);
    await setEnabled(creatorId, kind, true, now);
  }

  return { courses: catalog.courses.length, students: students.length, orders: orders.length };
}
