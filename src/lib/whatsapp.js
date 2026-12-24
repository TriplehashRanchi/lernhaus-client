import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { canRetry, engazo, EngazoError } from "@/lib/engazo";
import { hasFeature } from "@/lib/site";
import { courseNames } from "@/lib/automation-render";
import { formatInr } from "@/lib/money";
import { siteUrl } from "@/lib/site-url";
import { attachmentFolder } from "@/lib/whatsapp-attachment";
import { ATTACHMENTS, blanksIn, cleanProfile, cleanVariableMap, cleanWhatsappTemplate, IMPORTED_KIND, SAMPLE_VALUES, variablesIn, WHATSAPP_EVENTS, WHATSAPP_KINDS } from "@/lib/whatsapp-meta";

// WhatsApp for a school, through Engazo (docs/LMS-INTEGRATION.md). One school is one "workspace" at Engazo, named
// by its Creator.id. The number, the templates and what was sent are also kept here, so pages need no call to
// Engazo and nothing is ever sent twice.

// On for this deployment: the customer has the feature (customers/<id>/brand.js) and the key is set.
export const whatsappOn = () => hasFeature("whatsapp") && Boolean(process.env.ENGAZO_API_KEY);

const canSend = (account) => account?.status === "connected";

// ---------------------------------------------------------------- the number

// The school's workspace at Engazo, made the first time it is needed.
async function ensureWorkspace(creator) {
  try {
    return await engazo("GET", `/workspaces/ext:${creator.id}`);
  } catch (e) {
    if (!(e instanceof EngazoError) || e.status !== 404) throw e;
  }
  try {
    return await engazo("POST", "/workspaces", { body: { name: creator.displayName, external_id: creator.id } });
  } catch (e) {
    // Two clicks at once: the other one made it.
    if (e.code === "external_id_in_use") return engazo("GET", `/workspaces/ext:${creator.id}`);
    throw e;
  }
}

// Keeps our copy of the number as Engazo describes it. null = the school has no number.
async function saveNumber(creatorId, number) {
  if (!number) {
    await db.whatsappAccount.deleteMany({ where: { creatorId } });
    return null;
  }
  const data = {
    numberId: number.id,
    phone: number.display_phone_number ?? null,
    verifiedName: number.verified_name ?? null,
    status: number.status ?? "connected",
    paymentUrl: number.payment_url ?? null,
  };
  return db.whatsappAccount.upsert({ where: { creatorId }, create: { creatorId, ...data }, update: data });
}

// Asks Engazo for the school's number and the state of its templates, and brings our copy up to date.
// Returns the account, or null when nothing is connected.
export async function syncWhatsapp(creatorId) {
  let numbers;
  try {
    numbers = (await engazo("GET", "/numbers", { school: creatorId })).data ?? [];
  } catch (e) {
    if (e instanceof EngazoError && e.status === 404) return saveNumber(creatorId, null); // no workspace yet
    throw e;
  }
  const account = await saveNumber(creatorId, numbers.find((n) => n.status === "connected") ?? numbers[0] ?? null);
  if (account) await syncTemplates(creatorId);
  return account;
}

// "Connect WhatsApp": { connected: true } when the school already has a number (always so with a test key), or
// { url } to open, where the owner signs in with Facebook and picks a number. The link works once, for 1 hour.
export async function startConnect(creator, returnUrl) {
  await ensureWorkspace(creator);
  const account = await syncWhatsapp(creator.id);
  if (account && account.status !== "disconnected") return { connected: true };
  const { url } = await engazo("POST", "/connect-links", { school: creator.id, body: { return_url: returnUrl } });
  return { url };
}

// ---------------------------------------------------------------- the business profile

const noNumber = { error: "Connect your WhatsApp number first." };

// What customers see on the school's number: { about, description, address, email, websites, vertical, picture_url }.
// Straight from WhatsApp, so it is never kept here. null when no number is connected.
export async function getWhatsappProfile(creatorId) {
  const account = await db.whatsappAccount.findUnique({ where: { creatorId } });
  if (!account || account.status === "disconnected") return null;
  return engazo("GET", `/numbers/${account.numberId}/profile`, { school: creatorId });
}

// "Save" on the profile form. picture: a file this school uploaded here (its address), or empty to keep the picture.
// Returns { ok, profile } or { error, fieldErrors }.
export async function saveWhatsappProfile(creatorId, input, picture) {
  const clean = cleanProfile(input);
  if (clean.error) return clean;
  const account = await db.whatsappAccount.findUnique({ where: { creatorId } });
  if (!account || account.status === "disconnected") return noNumber;
  // Only a file this school uploaded here.
  if (picture && !String(picture).startsWith(attachmentFolder(creatorId))) return { error: "Upload the picture again." };
  try {
    const profile = await engazo("PATCH", `/numbers/${account.numberId}/profile`, { school: creatorId, body: { ...clean.ok, ...(picture ? { picture_url: picture } : {}) } });
    return { ok: true, profile };
  } catch (e) {
    // WhatsApp said no to a detail: its own words are the most useful thing to show.
    if (e instanceof EngazoError && e.status >= 400 && e.status < 500 && e.status !== 401 && e.status !== 403 && e.status !== 429) {
      return { error: `WhatsApp did not accept this profile: ${e.message}` };
    }
    throw e;
  }
}

// ---------------------------------------------------------------- templates

// The template as Engazo wants it. The blanks are named ({{name}}), each with an example for WhatsApp's reviewers.
function remoteTemplate(numberId, t) {
  const used = variablesIn(t.body);
  return {
    number_id: numberId,
    name: t.name,
    category: t.category,
    ...(used.length ? { parameter_format: "named" } : {}),
    // WhatsApp reviews the template with this file as its sample.
    ...(t.headerType ? { header: { format: ATTACHMENTS[t.headerType].format, example_url: t.headerUrl } } : {}),
    body: { text: t.body, ...(used.length ? { examples: Object.fromEntries(used.map((v) => [v, SAMPLE_VALUES[v]])) } : {}) },
    ...(t.buttonText ? { buttons: [{ type: "URL", text: t.buttonText, url: t.buttonUrl }] } : {}),
  };
}

// "Send for approval": checks the template, sends it to WhatsApp and keeps our copy. It starts as PENDING.
// Returns { ok } or { error, fieldErrors }.
export async function createWhatsappTemplate(creatorId, input) {
  const clean = cleanWhatsappTemplate(input);
  if (clean.error) return clean;
  const t = clean.value;
  const taken = { error: "Please fix the highlighted fields.", fieldErrors: { name: "You already have a template with this name" } };
  const [account, same] = await Promise.all([
    db.whatsappAccount.findUnique({ where: { creatorId } }),
    db.whatsappTemplate.findUnique({ where: { creatorId_name: { creatorId, name: t.name } }, select: { id: true } }),
  ]);
  if (!account) return { error: "Connect your WhatsApp number first." };
  if (same) return taken;
  // Only a file this school uploaded here.
  if (t.headerType && !t.headerUrl.startsWith(attachmentFolder(creatorId))) return { error: "Please fix the highlighted fields.", fieldErrors: { headerType: "Upload the file again" } };
  let remote;
  try {
    remote = await engazo("POST", "/templates", { school: creatorId, body: remoteTemplate(account.numberId, t) });
  } catch (e) {
    if (e.code === "conflict") return taken;
    // WhatsApp said no to the wording: its own words are the most useful thing to show.
    if (e instanceof EngazoError && e.status >= 400 && e.status < 500 && e.status !== 401 && e.status !== 403 && e.status !== 429) {
      return { error: `WhatsApp did not accept this template: ${e.message}` };
    }
    throw e;
  }
  await db.whatsappTemplate.create({ data: { creatorId, ...t, status: String(remote?.status ?? "PENDING"), rejectedReason: remote?.rejected_reason ?? null } });
  return { ok: true };
}

// Every template Engazo lists for the school, page by page.
async function listRemoteTemplates(creatorId) {
  const all = [];
  let cursor = null;
  do {
    const page = await engazo("GET", `/templates?limit=200${cursor ? `&starting_after=${encodeURIComponent(cursor)}` : ""}`, { school: creatorId });
    all.push(...(page?.data ?? []));
    cursor = page?.has_more ? page.next_cursor : null;
  } while (cursor);
  return all;
}

// A template made outside this app (in WhatsApp Manager), as a row of ours. It has no event of its own,
// so it is listed as "imported" and cannot be chosen for an event.
function importedTemplate(creatorId, remote) {
  const url = (remote.buttons ?? []).find((b) => b?.type === "URL" && b.url && b.text);
  return {
    creatorId,
    kind: IMPORTED_KIND,
    name: remote.name,
    category: remote.category ?? "UTILITY",
    body: remote.body?.text ?? "",
    buttonText: url?.text ?? null,
    buttonUrl: url?.url ?? null,
    status: String(remote.status ?? "PENDING"),
    rejectedReason: remote.rejected_reason ?? null,
  };
}

// Asks Engazo to pull in what Meta lists (also templates made in WhatsApp Manager), then copies every template
// and its state. Safe to run again.
async function syncTemplates(creatorId) {
  await engazo("POST", "/templates/sync", { school: creatorId, body: {} });
  const listed = await listRemoteTemplates(creatorId);
  const known = new Set((await db.whatsappTemplate.findMany({ where: { creatorId }, select: { name: true } })).map((t) => t.name));
  for (const remote of listed) {
    if (!remote?.name) continue;
    if (!known.has(remote.name)) {
      await db.whatsappTemplate.create({ data: importedTemplate(creatorId, remote) });
      known.add(remote.name);
    }
    await saveTemplateState(creatorId, remote);
  }
}

// Only an approved template can be sent, so anything else switches off the events that use it.
async function saveTemplateState(creatorId, remote) {
  if (!remote?.name) return;
  const status = String(remote.status ?? "PENDING");
  await db.whatsappTemplate.updateMany({ where: { creatorId, name: remote.name }, data: { status, rejectedReason: remote.rejected_reason ?? null } });
  if (status !== "APPROVED") {
    await db.whatsappAutomation.updateMany({ where: { creatorId, enabled: true, template: { name: remote.name } }, data: { enabled: false, enabledAt: null } });
  }
}

// Everything the WhatsApp pages show: the number, the school's templates, and each event with its template,
// its switch and how many were sent.
export async function getWhatsapp(creatorId) {
  const [account, templates, automations, sent] = await Promise.all([
    db.whatsappAccount.findUnique({ where: { creatorId } }),
    db.whatsappTemplate.findMany({ where: { creatorId }, orderBy: { createdAt: "desc" } }),
    db.whatsappAutomation.findMany({ where: { creatorId } }),
    db.whatsappSend.groupBy({ by: ["kind"], where: { creatorId, status: { in: ["SENT", "DELIVERED", "READ"] } }, _count: { _all: true } }),
  ]);
  return {
    account: account && { phone: account.phone, verifiedName: account.verifiedName, status: account.status, paymentUrl: account.paymentUrl },
    templates: templates.map(({ creatorId: _c, updatedAt: _u, ...t }) => t),
    events: WHATSAPP_KINDS.map((kind) => {
      const row = automations.find((a) => a.kind === kind);
      return { kind, templateId: row?.templateId ?? null, variableMap: row?.variableMap ?? null, enabled: Boolean(row?.enabled), sent: sent.find((s) => s.kind === kind)?._count._all ?? 0 };
    }),
  };
}

// ---------------------------------------------------------------- events

// "Choose your template": the approved template an event sends. It is one written for that event, or one made in
// WhatsApp Manager. The second kind has blanks of its own ({{1}}), so variableMap says which detail fills each.
export async function chooseWhatsappTemplate(creatorId, kind, templateId, variableMap) {
  if (!WHATSAPP_EVENTS[kind]) return { error: "Unknown event." };
  const template = await db.whatsappTemplate.findFirst({ where: { id: String(templateId ?? ""), creatorId, kind: { in: [kind, IMPORTED_KIND] } } });
  if (!template) return { error: "Choose a template." };
  if (template.status !== "APPROVED") return { error: "WhatsApp has not approved this template yet." };
  let map = null;
  if (template.kind === IMPORTED_KIND) {
    const clean = cleanVariableMap(kind, template.body, variableMap);
    if (clean.error) return { error: clean.error };
    map = clean.ok;
  }
  const data = { templateId: template.id, variableMap: map ?? Prisma.DbNull };
  await db.whatsappAutomation.upsert({ where: { creatorId_kind: { creatorId, kind } }, create: { creatorId, kind, ...data }, update: data });
  return { ok: true };
}

// The creator's switch. An event can be on only while it has an approved template and the number can send.
// Switching on records the moment: only what happens from then on triggers a message.
export async function setWhatsappEnabled(creatorId, kind, enabled, now = new Date()) {
  if (!WHATSAPP_EVENTS[kind]) return { error: "Unknown event." };
  const [account, row] = await Promise.all([
    db.whatsappAccount.findUnique({ where: { creatorId } }),
    db.whatsappAutomation.findUnique({ where: { creatorId_kind: { creatorId, kind } }, include: { template: true } }),
  ]);
  if (enabled) {
    if (!canSend(account)) return { error: "Connect your WhatsApp number first." };
    if (!row?.template) return { error: "Choose a template for this event first." };
    if (row.template.status !== "APPROVED") return { error: "WhatsApp has not approved this template yet." };
  }
  if (!row || row.enabled === enabled) return { ok: true };
  await db.whatsappAutomation.update({ where: { creatorId_kind: { creatorId, kind } }, data: { enabled, enabledAt: enabled ? now : null } });
  return { ok: true };
}

// ---------------------------------------------------------------- sending

// This person can't get this message. Trying again won't help.
const PERSON = ["opted_out", "not_opted_in", "undeliverable", "marketing_cooldown"];

// A value for a blank: one line (WhatsApp refuses line breaks and long gaps in a value), and never empty.
const tidy = (v) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, 500) || "-";
// The blanks are written old_date; the details arrive as oldDate.
const camel = (v) => v.replace(/_([a-z])/g, (_, c) => c.toUpperCase());

// The values for the blanks of a template. One written here has named blanks filled from the details of the same
// name. One made in WhatsApp Manager is filled as the school matched it: numbered blanks go as a list in order.
function bodyValues(template, variableMap, vars) {
  if (template.kind !== IMPORTED_KIND) {
    const used = variablesIn(template.body);
    return used.length ? Object.fromEntries(used.map((v) => [v, tidy(vars[camel(v)])])) : null;
  }
  const blanks = blanksIn(template.body);
  if (!blanks.length) return null;
  const value = (blank) => tidy(vars[camel(variableMap?.[blank] ?? "")]);
  if (blanks.every((b) => /^\d+$/.test(b))) return blanks.sort((a, b) => a - b).map(value);
  return Object.fromEntries(blanks.map((b) => [b, value(b)]));
}

// The template's file, as Engazo wants it with a message. WhatsApp fetches it from the link.
function headerFile(t) {
  const format = ATTACHMENTS[t.headerType]?.format;
  return { [format]: { link: t.headerUrl, ...(format === "document" && t.headerName ? { filename: t.headerName } : {}) } };
}

// When this person agreed, at one of this school's checkouts, to get updates on WhatsApp. null: they did not.
async function agreedAt(creatorId, email) {
  if (!email) return null;
  const order = await db.order.findFirst({
    where: { offer: { creatorId }, buyerEmail: { equals: String(email), mode: "insensitive" }, whatsappConsentAt: { not: null } },
    orderBy: { whatsappConsentAt: "desc" },
    select: { whatsappConsentAt: true },
  });
  return order?.whatsappConsentAt ?? null;
}

// Sends the message of one event to one person, once. Never throws: WhatsApp must not break a purchase or an email.
//   dedupeKey: what makes this message unique for its event (an order id...)
//   vars: the details the template's blanks are filled from ({ name, email, course... })
// Returns { status: "OFF" | "DUPLICATE" | "SENT" | "SKIPPED" | "FAILED", reason? }.
export async function sendWhatsapp({ creatorId, kind, dedupeKey, to, vars = {} }) {
  try {
    if (!whatsappOn()) return { status: "OFF" };
    const [account, automation] = await Promise.all([
      db.whatsappAccount.findUnique({ where: { creatorId } }),
      db.whatsappAutomation.findUnique({ where: { creatorId_kind: { creatorId, kind } }, include: { template: true } }),
    ]);
    const template = automation?.template;
    if (!canSend(account) || !automation?.enabled || template?.status !== "APPROVED") return { status: "OFF" };

    // Only one caller can take a message on, so two runs at once cannot send it twice.
    const made = await db.whatsappSend.createMany({ data: [{ creatorId, kind, dedupeKey }], skipDuplicates: true });
    if (made.count === 0) return { status: "DUPLICATE" };
    const finish = (data) => db.whatsappSend.updateMany({ where: { kind, dedupeKey }, data });
    const skip = async (reason) => {
      await finish({ status: "SKIPPED", reason });
      return { status: "SKIPPED", reason };
    };

    if (!to) return await skip("no_phone");
    // Marketing goes only to people who agreed at checkout.
    const consentAt = template.category === "MARKETING" ? await agreedAt(creatorId, vars.email) : null;
    if (template.category === "MARKETING" && !consentAt) return await skip("not_opted_in");

    const body_values = bodyValues(template, automation.variableMap, vars);
    try {
      const message = await engazo("POST", "/messages", {
        school: creatorId,
        key: `${kind}:${dedupeKey}`,
        timeoutMs: 8000,
        body: {
          to,
          template: {
            name: template.name,
            ...(body_values ? { body_values } : {}),
            ...(template.headerType ? { header: headerFile(template) } : {}),
          },
          ...(consentAt ? { consent: { source: "lms_checkout", at: consentAt.toISOString() } } : {}),
        },
      });
      await finish({ status: "SENT", messageId: message?.id ?? null });
      return { status: "SENT" };
    } catch (e) {
      const reason = PERSON.includes(e.code) ? e.code : e.code === "invalid_request" && e.field === "to" ? "invalid_phone" : null;
      if (reason) return await skip(reason);
      // No answer, or Engazo is busy: forget it was tried, so a later call can send it (the key stops a double).
      if (canRetry(e)) await db.whatsappSend.deleteMany({ where: { kind, dedupeKey, status: "PENDING" } });
      else await finish({ status: "FAILED", reason: String(e.code ?? e.message ?? "error").slice(0, 100) });
      console.error("whatsapp not sent", kind, e?.code ?? e?.message ?? e);
      return { status: "FAILED", reason: e.code ?? "error" };
    }
  } catch (e) {
    console.error("sendWhatsapp failed", kind, e?.message ?? e);
    return { status: "FAILED", reason: "error" };
  }
}

// The WhatsApp twin of the purchase email. Never throws, and never for the demo school.
export async function sendPurchaseWhatsapp({ order, offerTitle }) {
  try {
    if (!whatsappOn()) return { status: "OFF" };
    const offer = await db.offer.findUnique({
      where: { id: order.offerId },
      select: { creator: { select: { id: true, isDemo: true, displayName: true } }, items: { orderBy: { position: "asc" }, select: { course: { select: { title: true } } } } },
    });
    const creator = offer?.creator;
    if (!creator || creator.isDemo) return { status: "OFF" };
    return await sendWhatsapp({
      creatorId: creator.id,
      kind: "PURCHASE_CONFIRMATION",
      dedupeKey: order.id,
      to: order.buyerPhone,
      vars: {
        name: String(order.buyerName ?? "").trim().split(/\s+/)[0] || "there",
        email: order.buyerEmail,
        phone: order.buyerPhone,
        course: courseNames(offer.items.map((i) => i.course.title), offerTitle),
        offer: offerTitle,
        creator: creator.displayName,
        amount: order.amountInr > 0 ? formatInr(order.amountInr) : "Free",
        link: `${siteUrl()}/login?${new URLSearchParams({ next: "/learn", email: order.buyerEmail })}`,
      },
    });
  } catch (e) {
    console.error("sendPurchaseWhatsapp failed", e?.message ?? e);
    return { status: "FAILED", reason: "error" };
  }
}

// "Your refund is on its way", when the school has that event on. Never throws, and never for the demo school.
//   order: the refunded order, with its offer's title and creator ({ id, isDemo, displayName })
export async function sendRefundWhatsapp(order) {
  try {
    const creator = order?.offer?.creator;
    if (!whatsappOn() || !creator || creator.isDemo) return { status: "OFF" };
    return await sendWhatsapp({
      creatorId: creator.id,
      kind: "REFUND_PROCESSED",
      dedupeKey: order.id,
      to: order.buyerPhone,
      vars: {
        name: String(order.buyerName ?? "").trim().split(/\s+/)[0] || "there",
        email: order.buyerEmail,
        phone: order.buyerPhone,
        offer: order.offer.title,
        creator: creator.displayName,
        amount: formatInr(order.amountInr),
      },
    });
  } catch (e) {
    console.error("sendRefundWhatsapp failed", e?.message ?? e);
    return { status: "FAILED", reason: "error" };
  }
}

// ---------------------------------------------------------------- events from Engazo

// How far a message got. It never moves back (events can arrive out of order).
const RANK = { PENDING: 0, SENT: 1, DELIVERED: 2, READ: 3 };
const MESSAGE_STATUS = { "message.sent": "SENT", "message.delivered": "DELIVERED", "message.read": "READ", "message.failed": "FAILED" };

async function onMessage(type, message) {
  if (!message?.id) return;
  const row = await db.whatsappSend.findUnique({ where: { messageId: message.id } });
  if (!row) return;
  const status = MESSAGE_STATUS[type];
  if (status === "FAILED") {
    // A message that was delivered did not fail.
    if (row.status === "DELIVERED" || row.status === "READ") return;
    await db.whatsappSend.update({ where: { id: row.id }, data: { status, reason: String(message.error?.code ?? "failed").slice(0, 100) } });
    return;
  }
  if (row.status === "FAILED" || (RANK[row.status] ?? 0) >= RANK[status]) return;
  await db.whatsappSend.update({ where: { id: row.id }, data: { status } });
}

// One event from Engazo's webhook, already checked to be theirs. The same event twice is handled once; an event
// of a kind we do not know is ignored. Throws when it could not be handled, so Engazo sends it again.
export async function handleEngazoEvent(event) {
  if (!event?.id || !event?.type) return { ignored: true };
  const made = await db.whatsappEvent.createMany({ data: [{ id: String(event.id) }], skipDuplicates: true });
  if (made.count === 0) return { duplicate: true };
  try {
    const type = String(event.type);
    if (MESSAGE_STATUS[type]) {
      await onMessage(type, event.data?.message);
      return { ok: true };
    }
    // The rest is about one school: external_id is its Creator.id.
    const creatorId = event.external_id ? String(event.external_id) : null;
    const creator = creatorId ? await db.creator.findUnique({ where: { id: creatorId }, select: { id: true } }) : null;
    if (!creator) return { ignored: true };

    if (type === "number.connected") {
      await syncWhatsapp(creator.id);
    } else if (type === "number.updated" || type === "number.payment_issue") {
      const number = event.data?.number;
      if (number?.id) await saveNumber(creator.id, type === "number.payment_issue" ? { ...number, status: "needs_payment_method" } : number);
    } else if (type === "number.disconnected") {
      await db.whatsappAccount.updateMany({ where: { creatorId: creator.id }, data: { status: "disconnected" } });
    } else if (type.startsWith("template.")) {
      await saveTemplateState(creator.id, event.data?.template);
    } else {
      return { ignored: true };
    }
    return { ok: true };
  } catch (error) {
    // Not handled after all: let it come again.
    await db.whatsappEvent.deleteMany({ where: { id: String(event.id) } });
    throw error;
  }
}
