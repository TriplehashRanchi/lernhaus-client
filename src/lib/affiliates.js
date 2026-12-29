import { randomInt } from "node:crypto";
import { db } from "@/lib/db";
import { NOTE_MAX, PERCENT_MAX, PERCENT_MIN, UPI_PATTERN, cleanCode, offerPath } from "@/lib/affiliate-meta";
import { renderAutomation } from "@/lib/automation-render";
import { toCsv } from "@/lib/csv";
import { decrypt, encrypt } from "@/lib/crypto";
import { sendEmail } from "@/lib/email";
import { resolveBuyerAccount } from "@/lib/fulfil";
import { shortName } from "@/lib/gamification-meta";
import { accountNumberSchema, ifscSchema, legalNameSchema } from "@/lib/payout-details";
import { holdDays } from "@/lib/payments";
import { siteUrl } from "@/lib/site-url";
import { isAdminEmail } from "@/lib/admin-emails";
import { isDemoEmail } from "@/lib/demo/constants";
import { emailSchema, nameSchema } from "@/lib/validation";

// Affiliates: inviting them, their commission rates, what each has sold and is owed, and their own page.
// The creator pays affiliates outside the platform; "Mark as paid" records it. Everything takes explicit
// ids and checks ownership here, so the server actions stay thin.

const DAY = 24 * 60 * 60 * 1000;
const IST = 5.5 * 60 * 60 * 1000;

// ---------------------------------------------------------------- money

// What an affiliate's sales and payments add up to. A sale waits out the hold period (in case of a refund)
// before it is ready to pay.
export function balances(sales, payments, now = new Date()) {
  const cutoff = new Date(now.getTime() - holdDays() * DAY);
  let onHold = 0;
  let matured = 0;
  for (const s of sales) {
    if (s.cancelledAt) continue;
    if (s.createdAt > cutoff) onHold += s.commissionInr;
    else matured += s.commissionInr;
  }
  const paid = payments.reduce((sum, p) => sum + p.amountInr, 0);
  return {
    earned: onHold + matured,
    onHold,
    ready: Math.max(0, matured - paid),
    paid,
    // Paid for sales that were refunded afterwards: held back from the next payment.
    recover: Math.max(0, paid - matured),
  };
}

// Each sale's state. Payments cover the oldest ready sales first.
export function withStatus(sales, payments, now = new Date()) {
  const cutoff = new Date(now.getTime() - holdDays() * DAY);
  let left = payments.reduce((sum, p) => sum + p.amountInr, 0);
  return [...sales]
    .sort((a, b) => a.createdAt - b.createdAt)
    .map((s) => {
      if (s.cancelledAt) return { ...s, status: "Cancelled" };
      if (s.createdAt > cutoff) return { ...s, status: "On hold" };
      if (left >= s.commissionInr) {
        left -= s.commissionInr;
        return { ...s, status: "Paid" };
      }
      return { ...s, status: "Ready" };
    })
    .reverse();
}

// ---------------------------------------------------------------- the creator: people and rates

const LETTERS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"; // no characters that are easy to mix up

function newCode(name) {
  const start = String(name).toUpperCase().replace(/[^A-Z]/g, "").slice(0, 6);
  const end = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join("");
  return `${start || "REF"}${end}`;
}

async function sendInvite({ creator, name, email, send }) {
  const message = renderAutomation({
    from: creator.displayName,
    template: {
      subject: "{creator} invited you to be an affiliate",
      body: "<p>Hi {name},</p><p><strong>{creator}</strong> invited you to earn a commission by sharing their courses. Log in with this email address to get your links.</p>",
      buttonText: "View your affiliate links",
    },
    vars: {
      name: String(name ?? "").trim().split(/\s+/)[0] || "there",
      creator: creator.displayName,
      link: `${siteUrl()}/login?${new URLSearchParams({ next: "/learn/affiliate", email })}`,
    },
  });
  return (await send({ to: email, ...message, creatorId: creator.id })).ok;
}

// Invites someone by name and email, creating their account if they have none.
// Returns { ok, emailed } or { error, fieldErrors }.
export async function inviteAffiliate(creator, input, { send = sendEmail, resolveAccount = resolveBuyerAccount } = {}) {
  const name = nameSchema.safeParse(input?.name);
  const email = emailSchema.safeParse(input?.email);
  const fieldErrors = {};
  if (!name.success) fieldErrors.name = name.error.issues[0].message;
  if (!email.success) fieldErrors.email = email.error.issues[0].message;
  if (Object.keys(fieldErrors).length) return { error: "Please check the details.", fieldErrors };

  const refuse = (message) => ({ error: message, fieldErrors: { email: message } });
  const existing = await db.user.findUnique({ where: { email: email.data }, select: { id: true, creator: { select: { id: true } } } });
  // One account has one role.
  if (existing?.creator || isAdminEmail(email.data)) return refuse("This email belongs to a creator or admin account. Ask for a different email address.");
  // The shared demo accounts and sample students never join a real school.
  if (isDemoEmail(email.data)) return refuse("This is a demo address. Ask for a different email address.");
  if (existing && (await db.affiliate.findUnique({ where: { creatorId_userId: { creatorId: creator.id, userId: existing.id } } }))) {
    return refuse("This person is already your affiliate.");
  }

  const { user } = await resolveAccount({ name: name.data, email: email.data, phone: null });
  for (let attempt = 1; ; attempt++) {
    try {
      await db.affiliate.create({ data: { creatorId: creator.id, userId: user.id, code: newCode(name.data) } });
      break;
    } catch (error) {
      if (error?.code !== "P2002") throw error;
      if (await db.affiliate.findUnique({ where: { creatorId_userId: { creatorId: creator.id, userId: user.id } } })) return refuse("This person is already your affiliate.");
      if (attempt >= 5) throw error;
    }
  }
  return { ok: true, emailed: await sendInvite({ creator, name: name.data, email: email.data, send }) };
}

export async function resendInvite(creator, affiliateId, { send = sendEmail } = {}) {
  const row = await db.affiliate.findFirst({ where: { id: affiliateId, creatorId: creator.id }, select: { user: { select: { name: true, email: true } } } });
  if (!row) return { error: "This affiliate no longer exists." };
  const ok = await sendInvite({ creator, name: row.user.name, email: row.user.email, send });
  return ok ? { ok: true } : { error: "The email could not be sent." };
}

export async function setAffiliateStatus(creatorId, affiliateId, status) {
  if (!["ACTIVE", "PAUSED"].includes(status)) return { error: "Unknown status." };
  const done = await db.affiliate.updateMany({ where: { id: affiliateId, creatorId }, data: { status } });
  return done.count ? { ok: true } : { error: "This affiliate no longer exists." };
}

// Paid offers only: a free one pays no commission.
export function listAffiliateOffers(creatorId) {
  return db.offer.findMany({
    where: { creatorId, type: { not: "FREE" }, status: { not: "ARCHIVED" } },
    orderBy: { createdAt: "desc" },
    select: { id: true, title: true, slug: true, status: true, priceInr: true, affiliatePercent: true },
  });
}

// `percent` null switches affiliates off for the offer.
export async function setOfferCommission(creatorId, offerId, percent) {
  let value = null;
  if (percent !== null) {
    value = String(percent).trim() === "" ? NaN : Number(percent);
    if (!Number.isInteger(value) || value < PERCENT_MIN || value > PERCENT_MAX) return { error: `Use a whole number from ${PERCENT_MIN} to ${PERCENT_MAX}.` };
  }
  const done = await db.offer.updateMany({ where: { id: offerId, creatorId, type: { not: "FREE" } }, data: { affiliatePercent: value } });
  return done.count ? { ok: true } : { error: "This offer cannot have affiliates." };
}

// ---------------------------------------------------------------- the creator: results

// "2026-12-01" from a date box -> the start (or the end) of that day in India; null when empty or odd.
export function dayBound(value, end = false) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value ?? ""))) return null;
  const d = new Date(`${value}T${end ? "23:59:59.999" : "00:00:00.000"}+05:30`);
  return Number.isNaN(d.getTime()) ? null : d;
}

const person = { select: { name: true, email: true, phone: true } };
const displayName = (user) => user.name || user.email.split("@")[0];
const saleOrder = { select: { buyerName: true, buyerEmail: true, offer: { select: { title: true } } } };

// One affiliate's sales as the creator sees them, newest first, each with its state. All of the sales and
// payments are needed, because payments cover the oldest sales first.
const creatorSales = (affiliate, now) =>
  withStatus(affiliate.sales, affiliate.payments, now).map((s) => ({ id: s.id, buyer: s.order.buyerName, email: s.order.buyerEmail, offer: s.order.offer.title, amountInr: s.amountInr, commissionInr: s.commissionInr, createdAt: s.createdAt, status: s.status }));

// Every affiliate with their link clicks and sales between two dates (either may be null), and the totals.
// Refunded sales are left out.
export async function salesReport({ creatorId, from = null, to = null, now = new Date() }) {
  const range = from || to ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {};
  const affiliates = await db.affiliate.findMany({
    where: { creatorId },
    include: {
      user: person,
      _count: { select: { clicks: { where: range } } },
      sales: { include: { order: saleOrder } },
      payments: true,
    },
  });
  const inRange = (s) => (!from || s.createdAt >= from) && (!to || s.createdAt <= to);
  const rows = affiliates
    .map((a) => {
      const sales = creatorSales(a, now).filter((s) => s.status !== "Cancelled" && inRange(s));
      return {
        id: a.id,
        name: displayName(a.user),
        email: a.user.email,
        phone: a.user.phone ?? "",
        status: a.status,
        clicks: a._count.clicks,
        sales,
        amountInr: sales.reduce((sum, s) => sum + s.amountInr, 0),
        commissionInr: sales.reduce((sum, s) => sum + s.commissionInr, 0),
      };
    })
    .sort((a, b) => b.amountInr - a.amountInr || b.clicks - a.clicks || a.name.localeCompare(b.name));
  const total = (key) => rows.reduce((sum, r) => sum + r[key], 0);
  return { rows, totals: { sales: rows.reduce((n, r) => n + r.sales.length, 0), amountInr: total("amountInr"), commissionInr: total("commissionInr") } };
}

const rupees = (paise) => (paise / 100).toFixed(2);

export function salesCsv(rows) {
  return toCsv([
    ["Name", "Email", "Phone", "Link clicks", "Sales", "Sales amount (INR)", "Commission (INR)"],
    ...rows.map((r) => [r.name, r.email, r.phone, r.clicks, r.sales.length, rupees(r.amountInr), rupees(r.commissionInr)]),
  ]);
}

// A saved bank account as shown on screen: never more than the last four digits of its number.
const bankOf = (a) => (a.accountEnc ? { name: a.accountName, ifsc: a.ifsc, last4: a.accountLast4 } : null);

// What each affiliate is owed, where to pay them, and what was paid.
export async function payoutsReport(creatorId, now = new Date()) {
  const affiliates = await db.affiliate.findMany({
    where: { creatorId },
    include: { user: person, sales: { include: { order: saleOrder } }, payments: { orderBy: { createdAt: "desc" } } },
  });
  return affiliates
    .map((a) => {
      const owed = balances(a.sales, a.payments, now);
      const bank = bankOf(a);
      return {
        id: a.id,
        name: displayName(a.user),
        email: a.user.email,
        upiId: a.upiId ? decrypt(a.upiId) : "",
        // The full account number is sent only when there is money to pay.
        bank: bank && { ...bank, number: owed.ready > 0 ? decrypt(a.accountEnc) : "" },
        ...owed,
        sales: creatorSales(a, now), // refunded ones included, marked Cancelled
        payments: a.payments.map((p) => ({ id: p.id, amountInr: p.amountInr, note: p.note, createdAt: p.createdAt })),
      };
    })
    .sort((a, b) => b.ready - a.ready || b.onHold - a.onHold || a.name.localeCompare(b.name));
}

// Records that the creator sent everything that is ready. `expectedInr` is the amount on their screen: if
// it changed meanwhile (a refund, or a second click), nothing is recorded.
export async function markPaid(creatorId, affiliateId, { expectedInr, note }, now = new Date()) {
  const text = String(note ?? "").trim();
  if (text.length > NOTE_MAX) return { error: `Keep the note under ${NOTE_MAX} characters.` };
  return db.$transaction(async (tx) => {
    // One at a time for this affiliate, so two clicks cannot record the same money twice.
    await tx.$queryRaw`SELECT id FROM "Affiliate" WHERE id = ${affiliateId} FOR UPDATE`;
    const affiliate = await tx.affiliate.findFirst({ where: { id: affiliateId, creatorId }, include: { sales: true, payments: true } });
    if (!affiliate) return { error: "This affiliate no longer exists." };
    const { ready } = balances(affiliate.sales, affiliate.payments, now);
    if (ready <= 0) return { error: "Nothing is ready to pay." };
    if (ready !== Number(expectedInr)) return { error: "The amount has changed. Check it again before paying." };
    await tx.affiliatePayment.create({ data: { affiliateId, amountInr: ready, note: text || null, createdAt: now } });
    return { ok: true };
  });
}

// ---------------------------------------------------------------- the affiliate's own page

export async function isAffiliate(userId) {
  return (await db.affiliate.count({ where: { userId } })) > 0;
}

// One block for each creator this person promotes. Buyers appear as a first name and initial only.
export async function affiliatePage(userId, now = new Date()) {
  const rows = await db.affiliate.findMany({
    where: { userId },
    orderBy: { invitedAt: "asc" },
    include: {
      creator: { select: { displayName: true, slug: true, offers: { where: { status: "PUBLISHED", type: { not: "FREE" }, affiliatePercent: { not: null } }, orderBy: { createdAt: "desc" }, select: { id: true, title: true, slug: true, priceInr: true, affiliatePercent: true } } } },
      _count: { select: { clicks: true } },
      sales: { include: { order: { select: { buyerName: true, offer: { select: { title: true } } } } } },
      payments: { orderBy: { createdAt: "desc" } },
    },
  });
  return rows.map((a) => ({
    id: a.id,
    creatorName: a.creator.displayName,
    paused: a.status === "PAUSED",
    upiId: a.upiId ? decrypt(a.upiId) : "",
    bank: bankOf(a),
    clicks: a._count.clicks,
    saleCount: a.sales.filter((s) => !s.cancelledAt).length,
    ...balances(a.sales, a.payments, now),
    links: a.status === "PAUSED" ? [] : a.creator.offers.map((o) => ({ id: o.id, title: o.title, percent: o.affiliatePercent, priceInr: o.priceInr, path: offerPath(a.creator.slug, o.slug, a.code) })),
    sales: withStatus(a.sales, a.payments, now).map((s) => ({ id: s.id, buyer: shortName(s.order.buyerName), offer: s.order.offer.title, amountInr: s.amountInr, commissionInr: s.commissionInr, createdAt: s.createdAt, status: s.status })),
    payments: a.payments.map((p) => ({ id: p.id, amountInr: p.amountInr, note: p.note, createdAt: p.createdAt })),
  }));
}

// Saves where an affiliate wants to be paid: a UPI ID, a bank account, both or neither. A blank account
// number keeps the saved one, and `removeBank` takes the bank account away.
export async function savePaymentDetails(userId, affiliateId, input) {
  const current = await db.affiliate.findFirst({ where: { id: affiliateId, userId } });
  if (!current) return { error: "This affiliate account was not found." };
  const text = (key) => String(input?.[key] ?? "").trim();
  const fieldErrors = {};
  const read = (key, schema) => {
    const parsed = schema.safeParse(text(key));
    if (parsed.success) return parsed.data;
    fieldErrors[key] = parsed.error.issues[0].message;
    return null;
  };

  const upi = text("upiId");
  if (upi && !UPI_PATTERN.test(upi)) fieldErrors.upiId = "Enter a UPI ID like name@bank.";

  const bank = { accountName: null, accountEnc: null, accountLast4: null, ifsc: null };
  const typed = ["accountName", "accountNumber", "accountNumberConfirm", "ifsc"].some((key) => text(key));
  if (!input?.removeBank && (current.accountEnc || typed)) {
    bank.accountName = read("accountName", legalNameSchema);
    bank.ifsc = read("ifsc", ifscSchema);
    if (current.accountEnc && !text("accountNumber") && !text("accountNumberConfirm")) {
      bank.accountEnc = current.accountEnc;
      bank.accountLast4 = current.accountLast4;
    } else {
      const number = read("accountNumber", accountNumberSchema);
      if (number && number !== text("accountNumberConfirm")) fieldErrors.accountNumberConfirm = "The account numbers do not match";
      else if (number) {
        bank.accountEnc = encrypt(number);
        bank.accountLast4 = number.slice(-4);
      }
    }
  }
  if (Object.keys(fieldErrors).length) return { error: "Please fix the highlighted fields.", fieldErrors };

  await db.affiliate.update({ where: { id: current.id }, data: { upiId: upi ? encrypt(upi) : null, ...bank } });
  return { ok: true };
}

// ---------------------------------------------------------------- clicks

// Counts one visitor opening an affiliate link for an offer, at most once a day. Wrong or switched-off
// links are ignored quietly.
export async function recordClick({ offerId, code, visitorKey, viewerId = null, now = new Date() }) {
  const ref = cleanCode(code);
  if (!ref || !/^[A-Za-z0-9-]{8,64}$/.test(String(visitorKey ?? ""))) return false;
  const offer = await db.offer.findFirst({ where: { id: offerId, status: "PUBLISHED", affiliatePercent: { not: null } }, select: { creatorId: true } });
  if (!offer) return false;
  const affiliate = await db.affiliate.findUnique({ where: { creatorId_code: { creatorId: offer.creatorId, code: ref } }, select: { id: true, status: true, userId: true } });
  if (!affiliate || affiliate.status !== "ACTIVE" || affiliate.userId === viewerId) return false;
  const day = new Date(now.getTime() + IST).toISOString().slice(0, 10);
  const made = await db.affiliateClick.createMany({ data: [{ affiliateId: affiliate.id, offerId, visitorKey, day, createdAt: now }], skipDuplicates: true });
  return made.count === 1;
}
