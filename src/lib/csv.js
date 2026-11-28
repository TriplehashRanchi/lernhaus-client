// Spreadsheet files for the "Export" buttons.

// A spreadsheet treats a cell starting with = + - @ as a formula, so those are made plain text.
const cell = (v) => {
  const s = String(v ?? "");
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

// rows: arrays of values, the first one being the headings.
export const toCsv = (rows) => rows.map((row) => row.map(cell).join(",")).join("\r\n");
