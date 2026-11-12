// Turns a pasted YouTube or Vimeo link into { provider, ref }, or null if it is neither.
// Cloudflare Stream uploads arrive in M4 and use their own provider value.

const YT_ID = /^[A-Za-z0-9_-]{11}$/;
const VIMEO_ID = /^\d{6,12}$/;

export function parseVideoUrl(input) {
  const raw = String(input ?? "").trim();
  if (!raw) return null;
  let url;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  if (!["http:", "https:"].includes(url.protocol)) return null;
  const host = url.hostname.replace(/^www\./, "").replace(/^m\./, "");
  const parts = url.pathname.split("/").filter(Boolean);

  if (host === "youtu.be") {
    return YT_ID.test(parts[0] ?? "") ? { provider: "YOUTUBE", ref: parts[0] } : null;
  }
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const v = url.searchParams.get("v");
    if (v && YT_ID.test(v)) return { provider: "YOUTUBE", ref: v };
    if (["embed", "shorts", "live", "v"].includes(parts[0]) && YT_ID.test(parts[1] ?? "")) {
      return { provider: "YOUTUBE", ref: parts[1] };
    }
    return null;
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const id = parts.find((p) => VIMEO_ID.test(p));
    return id ? { provider: "VIMEO", ref: id } : null;
  }
  return null;
}

// A link people can open to check the video (used in the editor).
export function videoWatchUrl(provider, ref) {
  if (provider === "YOUTUBE") return `https://www.youtube.com/watch?v=${ref}`;
  if (provider === "VIMEO") return `https://vimeo.com/${ref}`;
  return null;
}

// Only http(s) links may be stored for LINK lessons, so a lesson can never hold a javascript: URL.
export function parseWebUrl(input) {
  const raw = String(input ?? "").trim();
  if (!raw) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`);
    return ["http:", "https:"].includes(url.protocol) ? url.toString() : null;
  } catch {
    return null;
  }
}
