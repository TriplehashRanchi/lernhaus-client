import sanitizeHtml from "sanitize-html";

// Descriptions and lesson text come from the rich-text editor as HTML. Anything stored or
// shown to the public goes through this allow-list first, so pasted or crafted markup
// cannot run code.
const BASE_TAGS = ["p", "br", "strong", "b", "em", "i", "u", "h2", "h3", "ul", "ol", "li", "a"];

// Images are only accepted from our own public image bucket on R2, never from arbitrary sites.
function imagePrefix() {
  const base = String(process.env.R2_PUBLIC_URL ?? "").replace(/\/+$/, "");
  return base ? `${base}/` : null;
}

function options({ images }) {
  const prefix = images ? imagePrefix() : null;
  const allowImages = Boolean(prefix);
  return {
    allowedTags: allowImages ? [...BASE_TAGS, "img"] : BASE_TAGS,
    allowedAttributes: { a: ["href", "target", "rel"], ...(allowImages ? { img: ["src", "alt", "loading"] } : {}) },
    allowedSchemes: ["http", "https", "mailto"],
    allowProtocolRelative: false,
    transformTags: {
      a: (tagName, attribs) => ({
        tagName,
        attribs: { href: attribs.href ?? "", target: "_blank", rel: "noopener noreferrer nofollow" },
      }),
      ...(allowImages
        ? {
            img: (tagName, attribs) => ({
              tagName,
              attribs: {
                src: attribs.src?.startsWith(prefix) ? attribs.src : "",
                alt: (attribs.alt ?? "").slice(0, 200),
                loading: "lazy",
              },
            }),
          }
        : {}),
    },
    // An image whose source was rejected is dropped entirely.
    exclusiveFilter: (frame) => frame.tag === "img" && !frame.attribs.src,
  };
}

export function sanitizeRichText(html, { images = false } = {}) {
  return sanitizeHtml(String(html ?? ""), options({ images })).trim();
}

// Visible text length, used to reject "empty" descriptions such as "<p></p>".
export function plainTextLength(html) {
  return sanitizeHtml(String(html ?? ""), { allowedTags: [], allowedAttributes: {} })
    .replace(/&nbsp;/g, " ")
    .trim().length;
}

// True when the HTML has no text and no image.
export function isRichEmpty(html) {
  return plainTextLength(html) === 0 && !/<img\b/i.test(String(html ?? ""));
}

// Plain text from sanitized HTML, shortened for meta descriptions and cards.
export function richToText(html, max = 160) {
  // A space where a paragraph, heading, list item or line ends, so words do not run together.
  const spaced = String(html ?? "").replace(/<\/(p|h[1-6]|li|div|blockquote)>|<br\s*\/?>/gi, " ");
  const text = sanitizeHtml(spaced, { allowedTags: [], allowedAttributes: {} })
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}
