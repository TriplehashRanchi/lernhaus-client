import { site } from "@/lib/site";
import { CODE_LENGTH } from "@/lib/code-length";

// Plain, widely supported HTML (inline styles, no external images) plus a text version.
// Everything that comes from a user (names, offer titles) is escaped.

const esc = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const BRAND = "#f25c1f";

function layout({ preheader, body }) {
  return `<!doctype html>
<html lang="en"><body style="margin:0;background:#f1f5f9;font-family:Segoe UI,Arial,sans-serif;color:#0f172a">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:16px;padding:32px">
<tr><td style="font-size:18px;font-weight:600;color:${BRAND};padding-bottom:20px">${esc(site.name)}</td></tr>
<tr><td style="font-size:15px;line-height:1.6">${body}</td></tr>
</table>
<p style="max-width:480px;font-size:12px;color:#656565;margin:16px 0 0">You are receiving this email because of activity on ${esc(site.name)}.</p>
</td></tr></table></body></html>`;
}

const button = (href, label) =>
  `<a href="${esc(href)}" style="display:inline-block;background:${BRAND};color:#ffffff;text-decoration:none;font-weight:600;padding:12px 24px;border-radius:10px">${esc(label)}</a>`;

// The sign-in code.
export function loginCodeEmail({ code, minutes }) {
  const spaced = `${code.slice(0, 3)} ${code.slice(3)}`;
  return {
    subject: `${code} is your ${site.name} login code`,
    text: `Your ${site.name} login code is ${code}.\n\nIt works once and expires in ${minutes} minutes. If you did not ask for it, you can ignore this email.`,
    html: layout({
      preheader: `Your login code is ${code}`,
      body: `<p style="margin:0 0 16px">Use this code to log in:</p>
<p style="margin:0 0 16px;font-size:34px;font-weight:700;letter-spacing:6px;font-family:Consolas,Menlo,monospace;color:#0f172a">${esc(spaced)}</p>
<p style="margin:0;color:#475569">It works once and expires in ${esc(minutes)} minutes. If you did not ask for it, you can ignore this email.</p>`,
    }),
  };
}

// Receipt for a purchase or a free registration, with a button to log in and start learning. loginUrl is null for a
// payment page (an offer with no courses): there is nothing to learn, so the receipt has no button.
export function accessEmail({ name, offerTitle, creatorName, amountLabel, paid, when, reference, loginUrl }) {
  const heading = paid ? "Payment received" : "You're registered";
  const subject = paid ? `Your receipt for ${offerTitle}` : `You're in: ${offerTitle}`;
  const first = String(name ?? "").trim().split(/\s+/)[0] || "there";
  const next = loginUrl
    ? `Log in with this email address to start learning:\n${loginUrl}\n\nYou will get a ${CODE_LENGTH}-digit code by email each time you log in.`
    : "Keep this email as your receipt.";
  return {
    subject,
    text: `Hi ${first},\n\n${heading}.\n\nOffer: ${offerTitle}\nBy: ${creatorName}\nAmount: ${amountLabel}\nDate: ${when}\nReference: ${reference}\n\n${next}`,
    html: layout({
      preheader: `${heading} for ${offerTitle}`,
      body: `<p style="margin:0 0 16px">Hi ${esc(first)},</p>
<p style="margin:0 0 16px;font-size:20px;font-weight:600">${esc(heading)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;background:#f8fafc;border-radius:12px;padding:16px;font-size:14px">
<tr><td style="color:#656565;padding:3px 0">Offer</td><td align="right" style="padding:3px 0;font-weight:600">${esc(offerTitle)}</td></tr>
<tr><td style="color:#656565;padding:3px 0">By</td><td align="right" style="padding:3px 0">${esc(creatorName)}</td></tr>
<tr><td style="color:#656565;padding:3px 0">Amount</td><td align="right" style="padding:3px 0">${esc(amountLabel)}</td></tr>
<tr><td style="color:#656565;padding:3px 0">Date</td><td align="right" style="padding:3px 0">${esc(when)}</td></tr>
<tr><td style="color:#656565;padding:3px 0">Reference</td><td align="right" style="padding:3px 0;font-family:Consolas,Menlo,monospace;font-size:12px">${esc(reference)}</td></tr>
</table>
${
        loginUrl
          ? `<p style="margin:0 0 20px">${button(loginUrl, "Log in and start learning")}</p>
<p style="margin:0;color:#475569;font-size:13px">Log in with this email address. We send a ${CODE_LENGTH}-digit code by email each time, so there is no password to remember.</p>`
          : `<p style="margin:0;color:#475569;font-size:13px">Keep this email as your receipt.</p>`
      }`,
    }),
  };
}

// Tells someone a creator added them to their team, with a button to sign in to the dashboard.
export function teamInviteEmail({ schoolName, loginUrl }) {
  return {
    subject: `${schoolName} added you to their team on ${site.name}`,
    text: `${schoolName} added you to their team on ${site.name}, so you can help run their school.\n\nLog in with this email address to open their dashboard:\n${loginUrl}\n\nYou will get a ${CODE_LENGTH}-digit code by email each time you log in. If you weren't expecting this, you can ignore this email.`,
    html: layout({
      preheader: `${schoolName} added you to their team`,
      body: `<p style="margin:0 0 16px;font-size:20px;font-weight:600">You're on the team</p>
<p style="margin:0 0 20px"><strong>${esc(schoolName)}</strong> added you to their team on ${esc(site.name)}, so you can help run their school.</p>
<p style="margin:0 0 20px">${button(loginUrl, "Open the dashboard")}</p>
<p style="margin:0;color:#475569;font-size:13px">Log in with this email address. We send a ${CODE_LENGTH}-digit code by email each time, so there is no password to remember. If you weren't expecting this, you can ignore this email.</p>`,
    }),
  };
}
