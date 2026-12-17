import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

// Same set-up as demo-seed.test.js: a fixed copy of the content, and no uploaded samples.
const media = vi.hoisted(() => ({ videos: {}, files: {} }));
vi.mock("@/lib/demo/sample-media.json", () => ({ default: media }));
vi.mock("@/lib/demo/content", () => import("../fixtures/demo-content.js"));

import { db } from "@/lib/db";
import { demoContent } from "@/lib/demo/content";
import { checkContent, seedDemoSchool } from "@/lib/demo/seed";
import { DEMO_CREATOR_EMAIL, DEMO_STUDENT_EMAIL, isDemoEmail } from "@/lib/demo/constants";
import { leadViewCounts, leadWhere, schoolTags } from "@/lib/leads";
import { resetDb } from "../helpers/factory.js";

const NOW = new Date("2026-12-04T06:30:00Z");

beforeEach(resetDb);
afterAll(() => db.$disconnect());

async function demoAccounts() {
  const user = await db.user.create({ data: { id: randomUUID(), email: DEMO_CREATOR_EMAIL, name: "Demo Creator", role: "CREATOR" } });
  const creator = await db.creator.create({ data: { userId: user.id, slug: demoContent.school.slug, displayName: demoContent.school.displayName, isDemo: true } });
  const student = await db.user.create({ data: { id: randomUUID(), email: DEMO_STUDENT_EMAIL, name: "Demo Student" } });
  return { creator, student, user };
}

// The sample leads of the real content.js (the fixture above has none).
const realLeads = async () => (await vi.importActual("@/lib/demo/content")).demoContent.leads;

describe("the demo school's leads", () => {
  it("are valid in content.js", async () => {
    const { demoContent: real } = await vi.importActual("@/lib/demo/content");
    expect(real.leads.length).toBeGreaterThan(10);
    expect(() => checkContent(real)).not.toThrow();
  });

  it("rejects a mistake in the leads before anything is deleted", () => {
    const broken = (change) => {
      const content = structuredClone(demoContent);
      content.leads = [{ name: "A", email: "a", phone: "9000000001", status: "NEW", tags: [] }, { name: "B", email: "b", phone: "9000000002", status: "NEW", tags: [] }];
      change(content);
      return () => checkContent(content);
    };
    expect(broken(() => {})).not.toThrow();
    expect(broken((c) => (c.leads[0].status = "HOT"))).toThrow(/unknown status/);
    expect(broken((c) => (c.leads[1].email = c.leads[0].email))).toThrow(/lead email/);
    expect(broken((c) => (c.leads[0].phone = "123"))).toThrow(/phone/);
    expect(broken((c) => (c.leads[0].calls = [{ outcome: "WAVED" }]))).toThrow(/call outcome/);
  });

  it("are made with tags, calls, follow-ups and the demo creator as owner of some", async () => {
    const { creator, student, user } = await demoAccounts();
    const leads = await realLeads();
    await seedDemoSchool({ creatorId: creator.id, studentUserId: student.id, now: NOW, content: { ...demoContent, leads } });

    const rows = await db.lead.findMany({ where: { creatorId: creator.id } });
    expect(rows).toHaveLength(leads.length);
    expect(rows.every((l) => isDemoEmail(l.email))).toBe(true); // nothing can reach a real person
    expect(rows.filter((l) => l.assignedUserId === user.id).length).toBeGreaterThan(0);
    expect(rows.filter((l) => !l.assignedUserId).length).toBeGreaterThan(0);

    const calls = await db.leadCall.count({ where: { creatorId: creator.id } });
    expect(calls).toBe(leads.reduce((n, l) => n + (l.calls?.length ?? 0), 0));
    expect(rows.reduce((n, l) => n + l.callCount, 0)).toBe(calls);

    const tags = await schoolTags(creator.id);
    expect(tags.length).toBeGreaterThan(3);
    expect(await db.lead.count({ where: leadWhere(creator.id, { tag: "Hot" }) })).toBeGreaterThan(0);

    const counts = await leadViewCounts(creator.id, { me: user.id });
    expect(counts.mine).toBeGreaterThan(0);
    expect(counts.overdue).toBeGreaterThan(0);
    expect(counts.new).toBeGreaterThan(0);
  });

  it("are left out when content.js has none", async () => {
    const { creator, student } = await demoAccounts();
    await seedDemoSchool({ creatorId: creator.id, studentUserId: student.id, now: NOW });
    expect(await db.lead.count({ where: { creatorId: creator.id } })).toBe(0);
  });
});
