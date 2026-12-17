import { readSheet } from "read-excel-file/node";
import { parseLead } from "@/lib/leads";
import { MAX_TAGS, cleanTag } from "@/lib/lead-meta";

// Reading a spreadsheet of leads (a CSV or an Excel .xlsx file) into rows the Leads page can add.

export const MAX_ROWS = 5000;
export const MAX_BYTES = 4 * 1024 * 1024;

// A CSV text into rows of cells. Handles quoted cells (with commas, quotes and line breaks in them), a leading byte-order
// mark, and files that use ; or a tab instead of a comma (as some Excel setups save them).
export function parseCsv(input) {
  const text = String(input ?? "").replace(/^﻿/, "");
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = [",", ";", "\t"].map((d) => [d, firstLine.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') (cell += '"', i++);
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === delimiter) (row.push(cell), (cell = ""));
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length) (row.push(cell), rows.push(row));
  return rows;
}

const plain = (v) => {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? "" : v.toISOString().slice(0, 10);
  return String(v).trim();
};

// The first sheet of a file as rows of text. Returns { rows } or { error }.
export async function readTable(buffer, filename) {
  const name = String(filename ?? "").toLowerCase();
  try {
    if (name.endsWith(".csv") || name.endsWith(".txt")) return { rows: parseCsv(buffer.toString("utf8")).map((r) => r.map(plain)) };
    if (name.endsWith(".xlsx")) {
      const data = await readSheet(buffer);
      return { rows: data.map((r) => r.map(plain)) };
    }
  } catch {
    return { error: "We could not read that file. Save it again as .csv or .xlsx and try again." };
  }
  return { error: "Upload a .csv or .xlsx file." };
}

// "hot, webinar; April" into ["hot", "webinar", "April"]: cleaned, no repeats (any capitals), at most MAX_TAGS.
export function splitTags(value) {
  const out = [];
  for (const part of String(value ?? "").split(/[,;|\n]/)) {
    const tag = cleanTag(part);
    if (tag && !out.some((t) => t.toLowerCase() === tag.toLowerCase())) out.push(tag);
  }
  return out.slice(0, MAX_TAGS);
}

// Rows with a heading line first, as [{ row, lead } | { row, error }] with row the line number in the file.
// The headings are matched like the webhook's field names ("Name", "Mobile", "Email ID"...); other columns are kept as extra details.
export function tableToLeads(rows) {
  const [head, ...rest] = rows.filter((r, i) => i === 0 || r.some((c) => c !== ""));
  if (!head || !head.some(Boolean)) return { error: "The first row must have the column names (Name, Phone, Email...)." };
  if (rest.length > MAX_ROWS) return { error: `A file can have up to ${MAX_ROWS.toLocaleString("en-IN")} leads. Split it and upload it in parts.` };
  if (!rest.length) return { error: "The file has no leads in it." };
  const names = head.map((h) => h.trim());
  return {
    items: rest.map((cells) => {
      const all = names.map((n, i) => [n, cells[i] ?? ""]).filter(([n]) => n);
      const isTags = ([n]) => /^tags?$/.test(n.toLowerCase().replace(/[^a-z]/g, ""));
      const parsed = parseLead(Object.fromEntries(all.filter((e) => !isTags(e))));
      const tags = splitTags(all.filter(isTags).map(([, v]) => v).join(","));
      return parsed.error ? { error: parsed.error } : { lead: { ...parsed.lead, tags } };
    }).map((item, i) => ({ row: i + 2, ...item })),
  };
}
