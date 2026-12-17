import { db } from "@/lib/db";
import { DEMO_EMAIL_DOMAIN } from "@/lib/demo/constants";
import { DAY, HOUR, ago, istDay, makeId } from "./seed-tools.js";

// The demo school's leads, from content.leads: some new, some being called, some won or lost, with tags, a call history
// and follow-ups (some due today, some overdue). The ones marked `mine` are given to the demo creator.
// A follow-up is set for 5 pm India time on its day, so it reads the same whenever the reset runs.
export async function seedLeads({ creatorId, creatorUserId, content, now }) {
  const sample = content.leads ?? [];
  if (!sample.length) return 0;
  const dueAt = (days) => new Date(`${istDay(new Date(now.getTime() + days * DAY))}T17:00:00+05:30`);
  const leads = [];
  const calls = [];
  sample.forEach((l, i) => {
    const id = makeId();
    const made = ago(now, l.daysAgo * DAY + (i % 5) * HOUR);
    const done = l.calls ?? [];
    const last = done.at(-1);
    leads.push({
      id,
      creatorId,
      name: l.name,
      email: `${l.email}@${DEMO_EMAIL_DOMAIN}`,
      phone: `+91${l.phone}`,
      status: l.status,
      source: l.source ?? "",
      interest: l.interest ?? "",
      message: l.message ?? "",
      notes: l.notes ?? "",
      tags: l.tags ?? [],
      assignedUserId: l.mine ? creatorUserId : null,
      callCount: done.length,
      lastCalledAt: last ? ago(now, last.daysAgo * DAY) : null,
      nextFollowUpAt: typeof l.followUpInDays === "number" ? dueAt(l.followUpInDays) : null,
      createdAt: made,
    });
    for (const [n, c] of done.entries()) {
      calls.push({
        leadId: id,
        creatorId,
        byUserId: creatorUserId,
        byName: "Demo Creator",
        outcome: c.outcome,
        note: c.note ?? "",
        durationSec: typeof c.minutes === "number" ? c.minutes * 60 : null,
        followUpAt: n === done.length - 1 && typeof l.followUpInDays === "number" ? dueAt(l.followUpInDays) : null,
        calledAt: ago(now, c.daysAgo * DAY),
      });
    }
  });
  await db.lead.createMany({ data: leads });
  if (calls.length) await db.leadCall.createMany({ data: calls });
  return leads.length;
}
