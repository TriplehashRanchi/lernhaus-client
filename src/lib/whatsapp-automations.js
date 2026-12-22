import { db } from "@/lib/db";
import { dueFor } from "@/lib/automations";
import { siteUrl } from "@/lib/site-url";
import { sendWhatsapp, whatsappOn } from "@/lib/whatsapp";

// The scheduled run for WhatsApp: finds what each switched-on event wants to send now, exactly as the automatic
// emails do (lib/automations.js), and sends it through the school's own number. The purchase confirmation and
// the refund message are not here: they are sent the moment they happen (lib/purchase-email.js, lib/fulfil.js).

// How long to wait before these two, in hours.
const DELAY = { PURCHASE_DROPOFF: 3, PURCHASE_FAILED: 1 };
// "Workshop creation" is one event on WhatsApp, for one-off and repeating workshops.
const NOTICES = { WORKSHOP_SCHEDULED: ["WORKSHOP_SCHEDULED", "WORKSHOP_RECURRING"] };

const DAY = 24 * 60 * 60 * 1000;

// "Certificate ready": certificates issued since the event was switched on (a week back at most) that have not
// been announced yet. {{link}} opens the certificate.
async function certificatesDue(event, now) {
  const since = new Date(Math.max((event.enabledAt ?? now).getTime(), now.getTime() - 7 * DAY));
  const rows = await db.certificate.findMany({
    where: { revokedAt: null, issuedAt: { gte: since }, course: { creatorId: event.creatorId } },
    orderBy: { issuedAt: "asc" },
    take: 500,
    include: { user: { select: { email: true, name: true, phone: true } } },
  });
  if (rows.length === 0) return [];
  const taken = await db.whatsappSend.findMany({ where: { kind: event.kind, dedupeKey: { in: rows.map((r) => r.id) } }, select: { dedupeKey: true } });
  const done = new Set(taken.map((t) => t.dedupeKey));
  return rows
    .filter((r) => !done.has(r.id))
    .map((r) => ({
      key: r.id,
      ready: async () => true,
      vars: {
        name: String(r.user.name ?? "").trim().split(/\s+/)[0] || r.studentName.split(/\s+/)[0] || "there",
        email: r.user.email,
        phone: r.user.phone ?? "",
        course: r.courseTitle,
        creator: event.creator.displayName,
        link: `${siteUrl()}/certificates/${r.code}`,
      },
    }));
}

// Sends everything that is due, at most `limit` messages. Safe to run as often as you like: nobody gets the
// same message twice. The demo school never sends. Returns { sent, failed, skipped }.
export async function runWhatsappAutomations({ now = new Date(), limit = 300, checkPaid, checkFailed } = {}) {
  const totals = { sent: 0, failed: 0, skipped: 0 };
  if (!whatsappOn()) return totals;
  const events = await db.whatsappAutomation.findMany({
    where: {
      enabled: true,
      kind: { notIn: ["PURCHASE_CONFIRMATION", "REFUND_PROCESSED"] }, // these two are sent the moment they happen
      template: { status: "APPROVED" },
      creator: { isDemo: false, whatsappAccount: { status: "connected" } },
    },
    include: { creator: { select: { id: true, displayName: true, slug: true } } },
    orderBy: [{ creatorId: "asc" }, { kind: "asc" }],
  });
  // Messages tied to a clock go first: a reminder that waits for its turn can arrive after the workshop began.
  const urgent = (e) => (e.kind.startsWith("WORKSHOP_REMIND") ? 0 : 1);
  events.sort((a, b) => urgent(a) - urgent(b));

  const courses = new Map();
  for (const event of events) {
    if (totals.sent + totals.failed >= limit) break;
    const { creatorId, kind } = event;
    try {
      const template = { kind, creatorId, enabledAt: event.enabledAt, delay: DELAY[kind] ?? 0, creator: event.creator, noticeKinds: NOTICES[kind] };
      const list = kind === "CERTIFICATE_READY" ? await certificatesDue(event, now) : await dueFor(template, now, { checkPaid, checkFailed, courses, whatsapp: true });
      for (const due of list) {
        if (totals.sent + totals.failed >= limit) break;
        try {
          if (!(await due.ready())) {
            totals.skipped += 1;
            continue;
          }
          const result = await sendWhatsapp({ creatorId, kind, dedupeKey: due.key, to: due.vars.phone, vars: due.vars });
          totals[result.status === "SENT" ? "sent" : result.status === "FAILED" ? "failed" : "skipped"] += 1;
        } catch (error) {
          totals.skipped += 1;
          console.error("whatsapp automation skipped", kind, error?.message ?? error);
        }
      }
    } catch (error) {
      // One school's problem must not stop everyone else's messages.
      console.error("whatsapp automation failed", kind, creatorId, error?.message ?? error);
    }
  }
  return totals;
}
