import sanitizeHtml from "sanitize-html";

// Offer descriptions come from the rich-text editor as HTML. Anything stored or shown to
// the public goes through this allow-list first, so pasted or crafted markup cannot run code.
const OPTIONS = {
  allowedTags: ["p", "br", "strong", "b", "em", "i", "u", "h2", "h3", "ul", "ol", "li", "a"],
  allowedAttributes: { a: ["href", "target", "rel"] },
  allowedSchemes: ["http", "https", "mailto"],
  allowProtocolRelative: false,
  transformTags: {
    a: (tagName, attribs) => ({
      tagName,
      attribs: { href: attribs.href ?? "", target: "_blank", rel: "noopener noreferrer nofollow" },
    }),
  },
};

export function sanitizeRichText(html) {
  return sanitizeHtml(String(html ?? ""), OPTIONS).trim();
}

// Visible text length, used to reject "empty" descriptions such as "<p></p>".
export function plainTextLength(html) {
  return sanitizeHtml(String(html ?? ""), { allowedTags: [], allowedAttributes: {} })
    .replace(/&nbsp;/g, " ")
    .trim().length;
}
