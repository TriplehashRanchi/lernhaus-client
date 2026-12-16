import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { addLeadFile, leadFilePaths, leadFolder, MAX_LEAD_FILES, newLeadFilePath, removeLeadFile } from "@/lib/lead-files";
import { bulkDelete, deleteLead } from "@/lib/leads";
import { resetDb, makeCreator } from "../helpers/factory.js";

beforeEach(() => resetDb());
afterAll(() => db.$disconnect());

async function lead(creatorId, extra = {}) {
  return db.lead.create({ data: { creatorId, name: "Asha", phone: String(9000000000 + Math.floor(Math.random() * 99999999)), ...extra } });
}

describe("files on a lead", () => {
  it("gives an upload path inside the lead's folder, and refuses other leads, bad types and big files", async () => {
    const { creator } = await makeCreator();
    const other = await makeCreator();
    const l = await lead(creator.id);
    const ok = await newLeadFilePath({ creatorId: creator.id, leadId: l.id, name: "Payment screenshot.png", size: 1000 });
    expect(ok.path.startsWith(`${leadFolder(creator.id, l.id)}/`)).toBe(true);
    expect(ok.path).toMatch(/Payment-screenshot\.png$/);
    expect((await newLeadFilePath({ creatorId: other.creator.id, leadId: l.id, name: "a.pdf", size: 10 })).error).toBeTruthy(); // another school's lead
    expect((await newLeadFilePath({ creatorId: creator.id, leadId: l.id, name: "virus.exe", size: 10 })).error).toMatch(/not allowed/);
    expect((await newLeadFilePath({ creatorId: creator.id, leadId: l.id, name: "big.pdf", size: 26 * 1024 * 1024 })).error).toMatch(/too large/);
  });

  it("limits a telecaller to the leads given to them", async () => {
    const { user, creator } = await makeCreator();
    const mineLead = await lead(creator.id, { assignedUserId: user.id });
    const notMine = await lead(creator.id);
    expect((await newLeadFilePath({ creatorId: creator.id, leadId: mineLead.id, only: user.id, name: "a.pdf", size: 10 })).path).toBeTruthy();
    expect((await newLeadFilePath({ creatorId: creator.id, leadId: notMine.id, only: user.id, name: "a.pdf", size: 10 })).error).toBeTruthy();
  });

  it("records a file only when its path is in that lead's folder", async () => {
    const { creator } = await makeCreator();
    const a = await lead(creator.id);
    const b = await lead(creator.id);
    const path = `${leadFolder(creator.id, a.id)}/abc12345-kundli.pdf`;
    const res = await addLeadFile({ creatorId: creator.id, leadId: a.id, path, name: "kundli.pdf", size: 5000, byName: "Sagar" });
    expect(res.file).toMatchObject({ name: "kundli.pdf", size: 5000, mime: "application/pdf", byName: "Sagar" });
    expect((await addLeadFile({ creatorId: creator.id, leadId: b.id, path, name: "kundli.pdf", size: 5000 })).error).toMatch(/does not belong/);
    expect((await addLeadFile({ creatorId: creator.id, leadId: a.id, path: `${leadFolder(creator.id, a.id)}/../x.pdf`, name: "x.pdf", size: 5 })).error).toBeTruthy();
  });

  it("allows up to the limit of files on one lead", async () => {
    const { creator } = await makeCreator();
    const l = await lead(creator.id);
    await db.leadFile.createMany({ data: Array.from({ length: MAX_LEAD_FILES }, (_, i) => ({ leadId: l.id, creatorId: creator.id, name: `f${i}.pdf`, path: `p/${i}`, size: 1 })) });
    expect((await newLeadFilePath({ creatorId: creator.id, leadId: l.id, name: "one-more.pdf", size: 10 })).error).toMatch(/up to/);
  });

  it("removes a file's record and hands back its storage path, only within the school", async () => {
    const { creator } = await makeCreator();
    const other = await makeCreator();
    const l = await lead(creator.id);
    const { file } = await addLeadFile({ creatorId: creator.id, leadId: l.id, path: `${leadFolder(creator.id, l.id)}/x-a.pdf`, name: "a.pdf", size: 10 });
    expect((await removeLeadFile({ creatorId: other.creator.id, id: file.id })).error).toBeTruthy();
    expect(await removeLeadFile({ creatorId: creator.id, id: file.id })).toEqual({ ok: true, path: file.path });
    expect(await db.leadFile.count()).toBe(0);
  });

  it("returns the stored paths when a lead, or several, are deleted", async () => {
    const { creator } = await makeCreator();
    const a = await lead(creator.id);
    const b = await lead(creator.id);
    for (const l of [a, b]) await addLeadFile({ creatorId: creator.id, leadId: l.id, path: `${leadFolder(creator.id, l.id)}/x-doc.pdf`, name: "doc.pdf", size: 10 });
    expect(await leadFilePaths(creator.id, [a.id, b.id])).toHaveLength(2);
    expect((await deleteLead({ creatorId: creator.id, id: a.id })).paths).toEqual([`${leadFolder(creator.id, a.id)}/x-doc.pdf`]);
    expect((await bulkDelete({ creatorId: creator.id, selection: { ids: [b.id] } })).paths).toHaveLength(1);
    expect(await db.leadFile.count()).toBe(0); // the records go with their leads
  });
});
