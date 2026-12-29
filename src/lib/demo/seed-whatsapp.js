import { db } from "@/lib/db";
import { HOUR, DAY, ago, makeId } from "./seed-tools.js";

// The demo school's WhatsApp automation, from content.whatsapp: a connected (made-up) number, templates in every
// state, the events that are switched on and how many messages each one "sent". Nothing here talks to WhatsApp: the
// demo school never sends (see src/lib/whatsapp.js), and the rows below are only there to be looked at.
export async function seedWhatsapp({ creatorId, content, now }) {
  const w = content.whatsapp;
  if (!w) return 0;
  await db.whatsappAccount.create({ data: { creatorId, numberId: "demo-number", phone: w.number.phone, verifiedName: w.number.verifiedName, status: "connected" } });

  const created = new Map();
  for (const [i, t] of w.templates.entries()) {
    const row = await db.whatsappTemplate.create({
      data: {
        creatorId,
        kind: t.kind,
        name: t.name,
        category: t.category,
        body: t.body,
        buttonText: t.buttonText ?? null,
        buttonUrl: t.buttonUrl ?? null,
        status: t.status,
        rejectedReason: t.rejectedReason ?? null,
        createdAt: ago(now, (20 - i) * DAY),
      },
    });
    created.set(t.kind, row);
  }

  for (const kind of w.enabled ?? []) {
    const template = created.get(kind);
    await db.whatsappAutomation.create({ data: { creatorId, kind, templateId: template.id, enabled: true, enabledAt: ago(now, 14 * DAY) } });
  }

  const sends = [];
  for (const [kind, count] of Object.entries(w.sent ?? {})) {
    for (let n = 0; n < count; n++) {
      const at = ago(now, 1 * HOUR + ((n * 53) % (30 * 24)) * HOUR);
      sends.push({ id: makeId(), creatorId, kind, dedupeKey: `demo-${creatorId}-${kind}-${n}`, status: n % 3 === 0 ? "READ" : "DELIVERED", createdAt: at, updatedAt: at });
    }
  }
  if (sends.length) await db.whatsappSend.createMany({ data: sends });
  return created.size;
}
