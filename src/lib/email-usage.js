import { db } from "@/lib/db";
import { isAcademy, site } from "@/lib/site";

// How many emails each school sends through Plunk in a month, for its Usage & billing page. We count them
// ourselves as they are sent: Plunk has no billing API, and on the marketplace all schools share one project.

// The first of the month, UTC, the same month the video bill uses.
const thisMonth = (now = new Date()) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

// Called after Plunk accepts an email. creatorId: the school it was sent for. On an academy an email without
// one (a sign-in code) belongs to its only school; on the marketplace it is the platform's own and is not billed.
// Never throws: counting must not turn a sent email into a failed one.
export async function countEmail(creatorId) {
  try {
    const id = creatorId ?? (isAcademy() ? (await db.creator.findUnique({ where: { slug: site.school.slug }, select: { id: true } }))?.id : null);
    if (!id) return;
    const key = { creatorId: id, month: thisMonth() };
    await db.emailUsage.upsert({ where: { creatorId_month: key }, create: { ...key, count: 1 }, update: { count: { increment: 1 } } });
  } catch (e) {
    console.error("Could not count an email", e?.code ?? "", String(e?.message ?? e).split("\n").pop());
  }
}

export async function emailsThisMonth(creatorId) {
  try {
    const row = await db.emailUsage.findUnique({ where: { creatorId_month: { creatorId, month: thisMonth() } } });
    return row?.count ?? 0;
  } catch (e) {
    // P2021: this database has not had the email_usage migration yet, so nothing has been counted. The video
    // bill must still show. Any other problem is a real one.
    if (e?.code !== "P2021") throw e;
    console.error("Emails are not being counted: run `npx prisma migrate deploy` to create the EmailUsage table");
    return 0;
  }
}
