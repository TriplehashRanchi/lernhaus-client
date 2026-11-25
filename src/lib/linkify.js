// Finds web addresses in plain text so they can be shown as links. Nothing is stored differently: the
// text stays exactly as it was typed and this only runs when it is displayed.
//
// Only http://, https:// and www. addresses count. Everything else (javascript:, data:, mailto: ...) is
// left as ordinary text, so a post can never contain a link that runs something.

const URL_PATTERN = /(?:https?:\/\/|www\.)[^\s<>"']+/gi;
// Punctuation that usually belongs to the sentence around a link, not to the link.
const TRAILING = /[.,!?;:)\]}]+$/;

// "www.x.com" -> "https://www.x.com"; returns null when it is not a usable web address.
function toHref(found) {
  const href = /^www\./i.test(found) ? `https://${found}` : found;
  try {
    const url = new URL(href);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!url.hostname.includes(".")) return null;
    return url.toString();
  } catch {
    return null;
  }
}

// "Join here: https://x.com/a." -> [{ text: "Join here: " }, { text: "https://x.com/a", href: "https://x.com/a" }, { text: "." }]
export function splitLinks(input) {
  const text = String(input ?? "");
  const out = [];
  let last = 0;
  for (const match of text.matchAll(URL_PATTERN)) {
    let found = match[0];
    const tail = TRAILING.exec(found)?.[0] ?? "";
    if (tail) found = found.slice(0, -tail.length);
    const href = toHref(found);
    if (!href) continue;
    if (match.index > last) out.push({ text: text.slice(last, match.index) });
    out.push({ text: found, href });
    last = match.index + found.length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out.length ? out : [{ text }];
}

// Where a cut of `text` after `limit` characters may end without slicing a web address in half: the
// limit itself, or the end of the address that the limit falls inside.
export function safeCut(text, limit) {
  if (text.length <= limit) return text.length;
  for (const match of text.matchAll(URL_PATTERN)) {
    const end = match.index + match[0].length;
    if (match.index < limit && limit < end) return end;
  }
  return limit;
}
