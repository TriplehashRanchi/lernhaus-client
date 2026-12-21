import { site } from "@/lib/site";

// Turns a creator's template into the email that is sent. Used by the server when sending and by the
// editor for its live preview, so what the creator sees is what arrives.
//
// The body is HTML that was sanitised before it was stored. Everything put into it afterwards (names,
// titles, addresses) is escaped, so a student's name can never add markup.

// The deployment's brand colour (customers/<id>/brand.js).
const BRAND = site.colors[600];

export const escapeHtml = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

// "A", "A and B", "A, B and C": the courses an offer holds, in a sentence. `fallback` when it has none.
export function courseNames(titles, fallback = "") {
  if (titles.length === 0) return fallback;
  if (titles.length === 1) return titles[0];
  return `${titles.slice(0, -1).join(", ")} and ${titles.at(-1)}`;
}

// "{name}" and friends. An unknown word in braces is left as the creator typed it.
export function fill(text, vars, transform = (v) => v) {
  return String(text ?? "").replace(/\{([a-zA-Z]+)\}/g, (whole, key) => (Object.hasOwn(vars, key) ? transform(String(vars[key] ?? "")) : whole));
}

// Mail programs ignore style sheets, so the formatting is written on the tags themselves.
function inlineStyles(html) {
  return String(html ?? "")
    .replace(/<p>/g, '<p style="margin:0 0 16px">')
    .replace(/<h2>/g, '<h2 style="margin:0 0 12px;font-size:20px;line-height:1.35">')
    .replace(/<h3>/g, '<h3 style="margin:0 0 10px;font-size:17px;line-height:1.4">')
    .replace(/<ul>/g, '<ul style="margin:0 0 16px;padding-left:22px">')
    .replace(/<ol>/g, '<ol style="margin:0 0 16px;padding-left:22px">')
    .replace(/<li><p style="margin:0 0 16px">/g, '<li><p style="margin:0 0 4px">')
    .replace(/<img /g, '<img style="display:block;max-width:100%;height:auto;border-radius:10px;margin:0 0 16px" ');
}

// The plain-text twin of the HTML body: one line per paragraph or list item.
function toText(html) {
  return String(html ?? "")
    .replace(/<li[^>]*>/g, "- ")
    .replace(/<\/(p|h2|h3|li|ul|ol)>/g, "\n")
    .replace(/<br\s*\/?>/g, "\n")
    .replace(/<a [^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/g, "$2 ($1)")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

//   template: { subject, body, buttonText }
//   vars:     { name, email, phone, course, creator, amount, link }
//   from:     the name shown at the top of the email (the creator's)
//   receipt:  [[label, value]] shown under the message (purchase confirmation)
//   unsubscribeUrl: adds the "stop these emails" line (left out for receipts)
export function renderAutomation({ template, vars, from, receipt, unsubscribeUrl }) {
  // A subject is one line of plain text, whatever a variable holds.
  const subject = fill(template.subject, vars).replace(/[\r\n]+/g, " ").trim();
  const message = fill(template.body, vars, escapeHtml);
  const header = from || site.name;

  const receiptHtml = receipt?.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;background:#f8fafc;border-radius:12px;padding:16px;font-size:14px">${receipt
        .map(([k, v]) => `<tr><td style="color:#656565;padding:3px 0">${escapeHtml(k)}</td><td align="right" style="padding:3px 0;font-weight:600">${escapeHtml(v)}</td></tr>`)
        .join("")}</table>`
    : "";
  const button = vars.link
    ? `<p style="margin:4px 0 0"><a href="${escapeHtml(vars.link)}" style="display:inline-block;background:${BRAND};color:#ffffff;text-decoration:none;font-weight:600;padding:12px 24px;border-radius:10px">${escapeHtml(fill(template.buttonText, vars))}</a></p>`
    : "";
  const footer = unsubscribeUrl
    ? `You are receiving this because you joined or started to join a course by ${escapeHtml(header)}. <a href="${escapeHtml(unsubscribeUrl)}" style="color:#656565">Stop these emails</a>.`
    : `You are receiving this email because of activity on ${escapeHtml(site.name)}.`;

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#f8fafc;font-family:Verdana,Segoe UI,Arial,sans-serif;color:#334155">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;text-align:left">
<tr><td style="font-size:24px;font-weight:700;color:#0f172a;padding:0 0 28px;word-break:break-word">${escapeHtml(header)}</td></tr>
<tr><td style="background:#ffffff;padding:32px 24px;font-size:15px;line-height:1.7;word-break:break-word">${inlineStyles(message)}${receiptHtml}${button}</td></tr>
<tr><td style="padding:20px 24px;font-size:12px;line-height:1.5;color:#8a8a8a">${footer}</td></tr>
</table>
</td></tr></table></body></html>`;

  const text = [
    toText(message),
    receipt?.length ? receipt.map(([k, v]) => `${k}: ${v}`).join("\n") : "",
    vars.link ? `${fill(template.buttonText, vars)}: ${vars.link}` : "",
    unsubscribeUrl ? `Stop these emails: ${unsubscribeUrl}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  return { subject, html, text };
}
