// Splits what a creator pasted (a Facebook Pixel, Google Tag Manager or any <script> tags) into the scripts to run:
// each is either { src } for an https address or { code } for inline code. Anything outside <script> tags, such as
// the <noscript> fallback, is ignored.
export function parseScripts(snippet) {
  const out = [];
  for (const m of String(snippet ?? "").matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    const src = /\bsrc\s*=\s*["']([^"']+)["']/i.exec(m[1])?.[1];
    if (src) {
      const url = src.startsWith("//") ? `https:${src}` : src;
      if (/^https:\/\//i.test(url)) out.push({ src: url });
    } else if (m[2].trim()) {
      out.push({ code: m[2] });
    }
  }
  return out.slice(0, 10);
}
