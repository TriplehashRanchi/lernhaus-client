"use server";

import { revalidatePath } from "next/cache";
import { requireModule } from "@/lib/auth";
import { dayBound, inviteAffiliate, markPaid, resendInvite, salesCsv, salesReport, setAffiliateStatus, setOfferCommission } from "@/lib/affiliates";
import { rateLimit, waitText } from "@/lib/rate-limit";

const PATH = "/dashboard/affiliates";
const text = (v) => String(v ?? "");

// Runs a change for the signed-in creator and refreshes the affiliate pages when it worked.
async function change(fn) {
  const { creator } = await requireModule("affiliates", PATH);
  const res = await fn(creator);
  if (res.ok) revalidatePath(PATH, "layout");
  return res;
}

// Invitations send email to any address, so they are limited.
async function emailGate(creatorId) {
  const gate = await rateLimit({ key: `aff-invite:${creatorId}`, max: 30, windowSeconds: 60 * 60 });
  return gate.ok ? null : { error: `Too many invitations. Try again in ${waitText(gate.retryAfter)}.` };
}

export async function invite(input) {
  return change(async (creator) => (await emailGate(creator.id)) ?? inviteAffiliate(creator, input));
}

export async function sendInviteAgain(affiliateId) {
  return change(async (creator) => (await emailGate(creator.id)) ?? resendInvite(creator, text(affiliateId)));
}

export async function setStatus(affiliateId, status) {
  return change((creator) => setAffiliateStatus(creator.id, text(affiliateId), text(status)));
}

export async function setCommission(offerId, percent) {
  return change((creator) => setOfferCommission(creator.id, text(offerId), percent === null ? null : text(percent)));
}

export async function recordPayment(affiliateId, input) {
  return change((creator) => markPaid(creator.id, text(affiliateId), { expectedInr: Number(input?.expectedInr), note: text(input?.note) }));
}

export async function exportSales({ from, to } = {}) {
  const { creator } = await requireModule("affiliates", PATH);
  const { rows } = await salesReport({ creatorId: creator.id, from: dayBound(from), to: dayBound(to, true) });
  return { ok: true, csv: salesCsv(rows) };
}
