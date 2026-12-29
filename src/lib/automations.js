import { createHmac, timingSafeEqual } from "node:crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { AUTOMATIONS, BODY_MAX, BUTTON_MAX, EMAIL_KINDS, FROM_NAME_MAX, SAMPLE_RECEIPT, SAMPLE_VARS, SUBJECT_MAX } from "@/lib/automation-meta";
import { courseNames, renderAutomation } from "@/lib/automation-render";
import { sectionAccess } from "@/lib/drip";
import { sendEmail } from "@/lib/email";
import { formatInr } from "@/lib/money";
import { fetchOrderPayments, orderMode, paymentsConfigured } from "@/lib/razorpay";
import { isRichEmpty, sanitizeRichText } from "@/lib/rich-text";
import { siteUrl } from "@/lib/site-url";
import { WORKSHOP_KINDS, workshopCandidates } from "@/lib/workshop-notices";

// The creator's automatic emails: their settings and wording, and the scheduled run that sends the ones
// that are due. Purchase confirmations are sent at the moment of purchase (lib/purchase-email.js); all the
// others are found by runAutomations().

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const MAX_ATTEMPTS = 3;
const DROPOFF_FORGET_AFTER_DAYS = 7; // an abandoned checkout older than this is left alone

// ---------------------------------------------------------------- settings and templates

// A creator's template, with the standard wording wherever they have not saved their own.
function withDefaults(kind, row) {
  const d = AUTOMATIONS[kind].defaults;
  return {
    kind,
    enabled: row?.enabled ?? false,
    enabledAt: row?.enabledAt ?? null,
    subject: row?.subject ?? d.subject,
    body: row?.body ?? d.body,
    buttonText: row?.buttonText ?? d.buttonText,
    delay: row?.delay ?? d.delay,
  };
}

export async function getTemplate(creatorId, kind) {
  const row = await db.emailTemplate.findUnique({ where: { creatorId_kind: { creatorId, kind } } });
  return withDefaults(kind, row);
}

// Everything the Automations page shows: the sender settings, and each email with how many were sent.
export async function getAutomations(creatorId) {
  const [settings, rows, sent] = await Promise.all([
    db.emailSettings.findUnique({ where: { creatorId } }),
    db.emailTemplate.findMany({ where: { creatorId } }),
    db.emailSend.groupBy({ by: ["kind"], where: { creatorId, status: "SENT" }, _count: { _all: true } }),
  ]);
  return {
    settings: { fromName: settings?.fromName ?? "", replyTo: settings?.replyTo ?? "" },
    templates: EMAIL_KINDS.map((kind) => ({
      ...withDefaults(kind, rows.find((r) => r.kind === kind)),
      sent: sent.find((s) => s.kind === kind)?._count._all ?? 0,
    })),
  };
}

const oneLine = (v) => String(v ?? "").replace(/[\r\n\t]+/g, " ").trim();

export async function saveSettings(creatorId, input) {
  // The name goes into the "From" header, so it may not carry the characters that structure one.
  const fromName = oneLine(input?.fromName).replace(/[<>"@]/g, "").trim();
  const replyTo = oneLine(input?.replyTo).toLowerCase();
  const fieldErrors = {};
  if (fromName.length > FROM_NAME_MAX) fieldErrors.fromName = `Use at most ${FROM_NAME_MAX} characters`;
  if (replyTo && !z.email().safeParse(replyTo).success) fieldErrors.replyTo = "Enter a valid email address";
  if (Object.keys(fieldErrors).length) return { error: "Please fix the highlighted fields.", fieldErrors };
  const data = { fromName: fromName || null, replyTo: replyTo || null };
  await db.emailSettings.upsert({ where: { creatorId }, create: { creatorId, ...data }, update: data });
  return { ok: true };
}

// Checks and cleans what the editor sends. Returns { value } or { error, fieldErrors }.
export function cleanTemplate(kind, input) {
  const meta = AUTOMATIONS[kind];
  if (!meta) return { error: "Unknown email." };
  const subject = oneLine(input?.subject);
  const body = sanitizeRichText(input?.body, { images: true });
  const buttonText = oneLine(input?.buttonText);
  const fieldErrors = {};
  if (!subject) fieldErrors.subject = "Write a subject";
  else if (subject.length > SUBJECT_MAX) fieldErrors.subject = `Use at most ${SUBJECT_MAX} characters`;
  if (isRichEmpty(body)) fieldErrors.body = "Write a message";
  else if (body.length > BODY_MAX) fieldErrors.body = "This message is too long";
  if (!buttonText) fieldErrors.buttonText = "Write the button text";
  else if (buttonText.length > BUTTON_MAX) fieldErrors.buttonText = `Use at most ${BUTTON_MAX} characters`;
  let delay = 0;
  if (meta.delay) {
    delay = Number(input?.delay);
    if (!Number.isInteger(delay) || delay < meta.delay.min || delay > meta.delay.max) fieldErrors.delay = `Use a whole number from ${meta.delay.min} to ${meta.delay.max}`;
  }
  if (Object.keys(fieldErrors).length) return { error: "Please fix the highlighted fields.", fieldErrors };
  return { value: { subject, body, buttonText, delay } };
}

// Saves the wording. Whether it is on, and since when, is not changed.
export async function saveTemplate(creatorId, kind, input) {
  const clean = cleanTemplate(kind, input);
  if (clean.error) return clean;
  await db.emailTemplate.upsert({ where: { creatorId_kind: { creatorId, kind } }, create: { creatorId, kind, ...clean.value }, update: clean.value });
  return { ok: true };
}

// Switching an email on records the moment: only what happens from then on can trigger it, so nobody who
// joined long ago is suddenly emailed.
export async function setEnabled(creatorId, kind, enabled, now = new Date()) {
  if (!AUTOMATIONS[kind]) return { error: "Unknown email." };
  const current = await getTemplate(creatorId, kind);
  if (current.enabled === enabled) return { ok: true };
  const change = { enabled, enabledAt: enabled ? now : null };
  const { subject, body, buttonText, delay } = current;
  await db.emailTemplate.upsert({
    where: { creatorId_kind: { creatorId, kind } },
    create: { creatorId, kind, subject, body, buttonText, delay, ...change },
    update: change,
  });
  return { ok: true };
}

// The editor's "Send test email": the text on screen (saved or not) with made-up details.
export async function sendTestEmail({ creator, kind, input, to, send = sendEmail }) {
  const clean = cleanTemplate(kind, input);
  if (clean.error) return clean;
  const address = oneLine(to).toLowerCase();
  if (!z.email().safeParse(address).success) return { error: "Enter a valid email address." };
  const settings = await db.emailSettings.findUnique({ where: { creatorId: creator.id } });
  const from = settings?.fromName || creator.displayName;
  const message = renderAutomation({
    template: clean.value,
    vars: { ...SAMPLE_VARS, creator: creator.displayName },
    from,
    receipt: kind === "PURCHASE_CONFIRMATION" ? SAMPLE_RECEIPT : undefined,
    unsubscribeUrl: kind === "PURCHASE_CONFIRMATION" ? undefined : `${siteUrl()}/unsubscribe`,
  });
  const result = await send({ to: address, ...message, subject: `[Test] ${message.subject}`, fromName: from, replyTo: settings?.replyTo ?? undefined, creatorId: creator.id });
  return result.ok ? { ok: true } : { error: "The email could not be sent. Check the email settings of the platform." };
}

// ---------------------------------------------------------------- unsubscribing

// A link only we can make, so nobody can unsubscribe someone else by guessing.
function signature(creatorId, email) {
  const key = process.env.ENCRYPTION_KEY;
  if (!key) throw new Error("ENCRYPTION_KEY is not set");
  return createHmac("sha256", key).update(`unsubscribe:${creatorId}:${email.toLowerCase()}`).digest("base64url");
}

export function unsubscribeUrl(creatorId, email) {
  return `${siteUrl()}/unsubscribe?${new URLSearchParams({ c: creatorId, e: email.toLowerCase(), t: signature(creatorId, email) })}`;
}

export function validUnsubscribe(creatorId, email, token) {
  if (!creatorId || !email || !token) return false;
  const given = Buffer.from(String(token));
  const wanted = Buffer.from(signature(String(creatorId), String(email)));
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}

export async function optOut(creatorId, email, token) {
  if (!validUnsubscribe(creatorId, email, token)) return { error: "This link is not valid." };
  const creator = await db.creator.findUnique({ where: { id: creatorId }, select: { id: true } });
  if (!creator) return { error: "This link is not valid." };
  await db.emailOptOut.createMany({ data: [{ creatorId, email: email.toLowerCase() }], skipDuplicates: true });
  return { ok: true };
}

// ---------------------------------------------------------------- sending

// Takes an email on before sending it. Only one caller can win, so two runs at once cannot send it
// twice; one that failed may be taken on again, a few times at most.
export async function claimSend(creatorId, kind, dedupeKey) {
  const made = await db.emailSend.createMany({ data: [{ creatorId, kind, dedupeKey }], skipDuplicates: true });
  if (made.count === 1) return true;
  const again = await db.emailSend.updateMany({
    where: { kind, dedupeKey, status: "FAILED", attempts: { lt: MAX_ATTEMPTS } },
    data: { status: "PENDING", attempts: { increment: 1 } },
  });
  return again.count === 1;
}

export function finishSend(kind, dedupeKey, ok) {
  return db.emailSend.updateMany({ where: { kind, dedupeKey }, data: ok ? { status: "SENT", sentAt: new Date() } : { status: "FAILED" } });
}

const firstName = (name, email) => String(name ?? "").trim().split(/\s+/)[0] || String(email ?? "").split("@")[0] || "there";

// Students (per course) who match a progress message and have not had it. `condition` is the extra test.
// whatsapp: look at the WhatsApp messages already taken on instead of the emails (and not at email opt-outs).
//   s.total = lessons in the course, s.done = finished by this student, s.last = when the latest was,
//   s.r10 and s.r50 = when they passed 10% and 50% (empty until they have).
function progressCandidates(creatorId, kind, condition, whatsapp) {
  const untouched = whatsapp
    ? Prisma.sql`NOT EXISTS (SELECT 1 FROM "WhatsappSend" x WHERE x.kind = ${kind} AND x."dedupeKey" = e."userId"::text || ':' || e."courseId")`
    : Prisma.sql`NOT EXISTS (SELECT 1 FROM "EmailOptOut" o WHERE o."creatorId" = c."creatorId" AND o.email = lower(u.email))
      AND NOT EXISTS (
        SELECT 1 FROM "EmailSend" x
        WHERE x.kind = CAST(${kind} AS "EmailKind") AND x."dedupeKey" = e."userId"::text || ':' || e."courseId"
          AND (x.status <> 'FAILED' OR x.attempts >= ${MAX_ATTEMPTS}))`;
  return db.$queryRaw`
    SELECT e."userId"::text AS "userId", e."courseId", e."createdAt" AS "joinedAt", u.email, u.name, u.phone, c.title
    FROM "Enrollment" e
    JOIN "Course" c ON c.id = e."courseId"
    JOIN "User" u ON u.id = e."userId"
    CROSS JOIN LATERAL (
      SELECT count(l.id) AS total, count(p."lessonId") AS done, max(p."completedAt") AS last,
        -- when the lesson that took them to 10% / 50% of the course was finished
        (array_agg(p."completedAt" ORDER BY p."completedAt") FILTER (WHERE p."lessonId" IS NOT NULL))[GREATEST(1, ceil(count(l.id) * 0.10)::int)] AS r10,
        (array_agg(p."completedAt" ORDER BY p."completedAt") FILTER (WHERE p."lessonId" IS NOT NULL))[GREATEST(1, ceil(count(l.id) * 0.50)::int)] AS r50
      FROM "Module" m
      JOIN "Lesson" l ON l."moduleId" = m.id
      LEFT JOIN "LessonProgress" p ON p."lessonId" = l.id AND p."userId" = e."userId"
      WHERE m."courseId" = c.id
    ) s
    WHERE c."creatorId" = ${creatorId} AND c.status = 'PUBLISHED' AND s.total > 0
      AND ${untouched}
      AND ${condition}
    ORDER BY e."createdAt"
    LIMIT 500`;
}

// A date as the database stores it (UTC without a time zone), so comparisons do not depend on the
// database session's time zone.
const utc = (date) => Prisma.sql`CAST(${date.toISOString().replace("Z", "")} AS timestamp)`;

// Whether the student has an unfinished lesson that is open to them right now (the drip schedule may
// have locked everything that is left).
async function hasOpenLesson({ userId, courseId, joinedAt }, now, cache) {
  if (!cache.has(courseId)) {
    cache.set(
      courseId,
      await db.course.findUnique({
        where: { id: courseId },
        select: { dripType: true, modules: { orderBy: { position: "asc" }, select: { dripAfterDays: true, dripAt: true, lessons: { select: { id: true } } } } },
      })
    );
  }
  const course = cache.get(courseId);
  const done = await db.lessonProgress.findMany({ where: { userId, lesson: { module: { courseId } } }, select: { lessonId: true } });
  const completed = new Set(done.map((d) => d.lessonId));
  const sections = course.modules.map((m) => ({ dripAfterDays: m.dripAfterDays, dripAt: m.dripAt, lessonIds: m.lessons.map((l) => l.id) }));
  const access = sectionAccess({ dripType: course.dripType, sections, enrolledAt: joinedAt, completed, now });
  return sections.some((s, i) => access[i].unlocked && s.lessonIds.some((id) => !completed.has(id)));
}

// The emails one switched-on template wants to send now, as { key, to, vars, ready }. `ready()` is the
// last, slower check, made only for the ones about to be sent.
// whatsapp: the same question for a WhatsApp event (lib/whatsapp-automations.js). Then "already sent" is read
// from the WhatsApp messages, and an email opt-out does not count.
export async function dueFor(template, now, { checkPaid = paidAtRazorpay, checkFailed = failedAtRazorpay, courses = new Map(), whatsapp = false } = {}) {
  const { kind, creatorId, enabledAt, delay, creator } = template;
  const since = enabledAt ?? now;

  if (WORKSHOP_KINDS.has(kind)) {
    const rows = await workshopCandidates(template, now);
    return unsentCandidates(creatorId, kind, rows, whatsapp);
  }

  if (kind === "PURCHASE_DROPOFF" || kind === "PURCHASE_FAILED") {
    // Someone whose payment failed gets the failed-payment email, when that one is on, instead of this one.
    const failedOn =
      kind === "PURCHASE_DROPOFF" &&
      Boolean(
        whatsapp
          ? await db.whatsappAutomation.findFirst({ where: { creatorId, kind: "PURCHASE_FAILED", enabled: true }, select: { kind: true } })
          : await db.emailTemplate.findFirst({ where: { creatorId, kind: "PURCHASE_FAILED", enabled: true }, select: { kind: true } })
      );
    const from = new Date(Math.max(since.getTime(), now.getTime() - DROPOFF_FORGET_AFTER_DAYS * DAY));
    const orders = await db.order.findMany({
      where: { status: "CREATED", amountInr: { gt: 0 }, offer: { creatorId, status: "PUBLISHED" }, createdAt: { gte: from, lte: new Date(now.getTime() - delay * HOUR) } },
      orderBy: { createdAt: "desc" },
      take: 500,
      include: { offer: { select: { id: true, title: true, slug: true, items: { orderBy: { position: "asc" }, select: { courseId: true, course: { select: { title: true } } } } } } },
    });
    const seen = new Set();
    const out = [];
    for (const order of orders) {
      const email = order.buyerEmail.toLowerCase();
      const key = `${order.offerId}:${email}`;
      if (seen.has(key)) continue; // several tries at the same offer get one reminder
      seen.add(key);
      const [sent, optedOut, bought, enrolled] = await Promise.all([
        whatsapp
          ? db.whatsappSend.findFirst({ where: { kind, dedupeKey: key }, select: { id: true } })
          : db.emailSend.findFirst({ where: { kind, dedupeKey: key, OR: [{ status: { not: "FAILED" } }, { attempts: { gte: MAX_ATTEMPTS } }] }, select: { id: true } }),
        whatsapp ? null : db.emailOptOut.findUnique({ where: { creatorId_email: { creatorId, email } }, select: { email: true } }),
        db.order.findFirst({ where: { offerId: order.offerId, status: { in: ["PAID", "REFUNDED"] }, buyerEmail: { equals: email, mode: "insensitive" } }, select: { id: true } }),
        db.enrollment.findFirst({ where: { courseId: { in: order.offer.items.map((i) => i.courseId) }, user: { email: { equals: email, mode: "insensitive" } } }, select: { id: true } }),
      ]);
      if (sent || optedOut || bought || enrolled) continue;
      out.push({
        key,
        to: email,
        // Never remind someone who did pay: if Razorpay cannot say, wait for the next run.
        ready:
          kind === "PURCHASE_FAILED"
            ? () => checkFailed(order)
            : async () => !(await checkPaid(order)) && !(failedOn && (await checkFailed(order))),
        vars: {
          name: firstName(order.buyerName, email),
          email,
          phone: order.buyerPhone,
          course: courseNames(order.offer.items.map((i) => i.course.title), order.offer.title),
          offer: order.offer.title,
          creator: creator.displayName,
          amount: formatInr(order.amountInr),
          link: `${siteUrl()}/c/${creator.slug}/${order.offer.slug}`,
        },
      });
    }
    return out;
  }

  const cutoff = new Date(now.getTime() - delay * DAY);
  const condition =
    kind === "NOT_STARTED"
      ? Prisma.sql`s.done = 0 AND e."createdAt" >= ${utc(since)} AND e."createdAt" <= ${utc(cutoff)}`
      : kind === "COME_BACK"
        ? // The waiting period must have run out after the email was switched on.
          Prisma.sql`s.done > 0 AND s.done < s.total AND s.last <= ${utc(cutoff)} AND s.last >= ${utc(new Date(since.getTime() - delay * DAY))}`
        : kind === "PROGRESS_10"
          ? Prisma.sql`s.r10 >= ${utc(since)}`
          : kind === "PROGRESS_50"
            ? Prisma.sql`s.r50 >= ${utc(since)}`
            : Prisma.sql`s.done >= s.total AND s.last >= ${utc(since)}`;

  const rows = await progressCandidates(creatorId, kind, condition, whatsapp);
  return rows.map((r) => ({
    key: `${r.userId}:${r.courseId}`,
    to: r.email,
    ready: async () => kind !== "NOT_STARTED" && kind !== "COME_BACK" ? true : hasOpenLesson(r, now, courses),
    vars: {
      name: firstName(r.name, r.email),
      email: r.email,
      phone: r.phone ?? "",
      course: r.title,
      creator: creator.displayName,
      amount: "",
      link: `${siteUrl()}/login?${new URLSearchParams({ next: `/learn/${r.courseId}`, email: r.email })}`,
    },
  }));
}

// Workshop emails as { key, to, vars, ready }: without the people who opted out and the emails already sent.
async function unsentCandidates(creatorId, kind, rows, whatsapp) {
  if (rows.length === 0) return [];
  if (whatsapp) {
    const taken = await db.whatsappSend.findMany({ where: { kind, dedupeKey: { in: rows.map((r) => r.key) } }, select: { dedupeKey: true } });
    const done = new Set(taken.map((t) => t.dedupeKey));
    return rows.filter((r) => !done.has(r.key)).map((r) => ({ ...r, ready: async () => true }));
  }
  const [optedOut, taken] = await Promise.all([
    db.emailOptOut.findMany({ where: { creatorId, email: { in: [...new Set(rows.map((r) => r.to))] } }, select: { email: true } }),
    db.emailSend.findMany({ where: { kind, dedupeKey: { in: rows.map((r) => r.key) } }, select: { dedupeKey: true, status: true, attempts: true } }),
  ]);
  const stop = new Set(optedOut.map((o) => o.email));
  const done = new Set(taken.filter((t) => t.status !== "FAILED" || t.attempts >= MAX_ATTEMPTS).map((t) => t.dedupeKey));
  return rows.filter((r) => !stop.has(r.to) && !done.has(r.key)).map((r) => ({ ...r, ready: async () => true }));
}

// A payment attempt that really failed at Razorpay, with no successful one for the same order.
async function failedAtRazorpay(order) {
  const mode = orderMode(order);
  if (!order.razorpayOrderId || !paymentsConfigured(mode)) return false;
  const payments = await fetchOrderPayments(order.razorpayOrderId, mode);
  return payments.some((p) => p.status === "failed") && !payments.some((p) => p.status === "captured" || p.status === "authorized");
}

async function paidAtRazorpay(order) {
  const mode = orderMode(order);
  if (!order.razorpayOrderId || !paymentsConfigured(mode)) return false;
  const payments = await fetchOrderPayments(order.razorpayOrderId, mode);
  return payments.some((p) => p.status === "captured" || p.status === "authorized");
}

// Sends everything that is due, at most `limit` emails. Safe to run as often as you like.
// The demo school never sends: its students are fake.
// Returns { sent, failed, skipped }.
export async function runAutomations({ now = new Date(), limit = 300, send = sendEmail, checkPaid = paidAtRazorpay, checkFailed = failedAtRazorpay } = {}) {
  const templates = await db.emailTemplate.findMany({
    where: { enabled: true, kind: { not: "PURCHASE_CONFIRMATION" }, creator: { isDemo: false } },
    include: { creator: { select: { id: true, displayName: true, slug: true, emailSettings: true } } },
    orderBy: [{ creatorId: "asc" }, { kind: "asc" }],
  });
  // Emails tied to a clock go first: a reminder that waits for its turn can arrive after the workshop began.
  const urgent = (t) => (t.kind.startsWith("WORKSHOP_REMIND") ? 0 : 1);
  templates.sort((a, b) => urgent(a) - urgent(b));

  const totals = { sent: 0, failed: 0, skipped: 0 };
  const courses = new Map();
  for (const template of templates) {
    if (totals.sent + totals.failed >= limit) break;
    try {
      for (const due of await dueFor(template, now, { checkPaid, checkFailed, courses })) {
        if (totals.sent + totals.failed >= limit) break;
        try {
          if (!(await due.ready())) {
            totals.skipped += 1;
            continue;
          }
          const { creatorId, kind, creator } = template;
          if (!(await claimSend(creatorId, kind, due.key))) continue;
          const from = creator.emailSettings?.fromName || creator.displayName;
          const stop = unsubscribeUrl(creatorId, due.to);
          const message = renderAutomation({ template, vars: due.vars, from, unsubscribeUrl: stop });
          const result = await send({
            to: due.to,
            creatorId,
            ...message,
            fromName: from,
            replyTo: creator.emailSettings?.replyTo ?? undefined,
            headers: { "List-Unsubscribe": `<${stop}>` },
          });
          await finishSend(kind, due.key, result.ok);
          totals[result.ok ? "sent" : "failed"] += 1;
        } catch (error) {
          totals.skipped += 1;
          console.error("automation email skipped", template.kind, error?.message ?? error);
        }
      }
    } catch (error) {
      // One creator's problem must not stop everyone else's emails.
      console.error("automation failed", template.kind, template.creatorId, error?.message ?? error);
    }
  }
  return totals;
}
