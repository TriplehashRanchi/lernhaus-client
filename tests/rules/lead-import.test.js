import fs from "node:fs";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { importLeads } from "@/lib/leads";
import { parseCsv, readTable, tableToLeads } from "@/lib/lead-import";
import { resetDb, makeCreator } from "../helpers/factory.js";

beforeEach(() => resetDb());
afterAll(() => db.$disconnect());

describe("importing leads: reading the file", () => {
  it("reads quoted cells, line breaks inside them, a byte-order mark and semicolons", () => {
    expect(parseCsv('\uFEFFName,Message\r\n"Rao, Asha","said ""hi""\nthen left"\r\nRavi,ok')).toEqual([
      ["Name", "Message"],
      ["Rao, Asha", 'said "hi"\nthen left'],
      ["Ravi", "ok"],
    ]);
    expect(parseCsv("Name;Phone\nAsha;9812345678")).toEqual([["Name", "Phone"], ["Asha", "9812345678"]]);
  });

  it("reads an Excel file, with the phone number stored as a number", async () => {
    const table = await readTable(fs.readFileSync("tests/fixtures/leads.xlsx"), "leads.xlsx");
    const { items } = tableToLeads(table.rows);
    expect(items[0]).toMatchObject({ row: 2, lead: { name: "Asha Rao", phone: "9812345678", email: "asha@example.com", extra: { City: "Pune" } } });
    expect(items[1].lead).toMatchObject({ name: "Ravi", phone: "9822222222", email: null });
  });

  it("matches headings like the webhook does, keeps other columns, and flags rows with no email or phone", async () => {
    const { items } = tableToLeads(parseCsv("Full Name,Mobile No,Email ID,Batch\nAsha,98123 45678,ASHA@Example.com,Morning\nNobody,,,Evening\n,,,\n"));
    expect(items).toHaveLength(2);
    expect(items[0].lead).toMatchObject({ name: "Asha", phone: "9812345678", email: "asha@example.com", extra: { Batch: "Morning" } });
    expect(items[1]).toMatchObject({ row: 3, error: expect.stringMatching(/email or phone/) });
  });

  it("reads a Tags column into tags: split, cleaned, no repeats, not kept as an extra detail", async () => {
    const { items } = tableToLeads(parseCsv('Name,Email,Tags\nAsha,a@x.com,"hot, Webinar; HOT |  April  "\nBo,b@x.com,\n'));
    expect(items[0].lead.tags).toEqual(["hot", "Webinar", "April"]);
    expect(items[0].lead.extra).toEqual({});
    expect(items[1].lead.tags).toEqual([]);
  });

  it("saves the tags of imported leads", async () => {
    const { creator } = await makeCreator();
    await importLeads({ creatorId: creator.id, items: tableToLeads(parseCsv('Name,Email,Tag\nAsha,a@x.com,"hot, webinar"\n')).items });
    expect((await db.lead.findFirst({ where: { creatorId: creator.id } })).tags).toEqual(["hot", "webinar"]);
  });

  it("refuses a wrong file type, an empty file and too many rows", async () => {
    expect((await readTable(Buffer.from("x"), "leads.pdf")).error).toMatch(/csv or .xlsx/);
    expect(tableToLeads([["Name", "Phone"]]).error).toMatch(/no leads/);
    expect(tableToLeads([["Name", "Phone"], ...Array.from({ length: 5001 }, (_, i) => ["a", String(9000000000 + i)])]).error).toMatch(/up to 5,000/);
  });
});

describe("importing leads: adding them", () => {
  const items = (text) => tableToLeads(parseCsv(text)).items;

  it("adds new leads, skips ones already there or repeated in the file, and reports bad rows", async () => {
    const { creator } = await makeCreator();
    await db.lead.create({ data: { creatorId: creator.id, name: "Old", phone: "9812345678", status: "CONTACTED", notes: "keep me" } });
    const res = await importLeads({
      creatorId: creator.id,
      items: items("Name,Phone,Email\nDup by phone,9812345678,\nNew,9833333333,new@example.com\nNew again,,NEW@example.com\nNobody,,\n"),
    });
    expect(res).toMatchObject({ ok: true, added: 1, duplicates: 2, invalid: 1 });
    expect(res.problems[0].row).toBe(5);
    expect(await db.lead.count({ where: { creatorId: creator.id } })).toBe(2);
    const old = await db.lead.findFirst({ where: { creatorId: creator.id, phone: "9812345678" } });
    expect(old).toMatchObject({ name: "Old", status: "CONTACTED", notes: "keep me" }); // untouched
    expect((await db.lead.findFirst({ where: { creatorId: creator.id, email: "new@example.com" } })).source).toBe("Upload");
  });
});
