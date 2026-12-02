// The storefront's social links. Creators type a full address or just a handle; we keep a clean https:// address.

export const SOCIAL_SITES = [
  { key: "website", label: "Website", placeholder: "yourwebsite.com" },
  { key: "instagram", label: "Instagram", placeholder: "@yourname", base: "https://instagram.com/" },
  { key: "youtube", label: "YouTube", placeholder: "youtube.com/@yourchannel", base: "https://youtube.com/" },
  { key: "x", label: "X (Twitter)", placeholder: "@yourname", base: "https://x.com/" },
];

const HOSTS = {
  instagram: ["instagram.com", "www.instagram.com"],
  youtube: ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"],
  x: ["x.com", "www.x.com", "twitter.com", "www.twitter.com"],
};

// Returns { url } (empty string when blank) or { error }.
export function cleanSocialLink(key, raw) {
  const text = String(raw ?? "").trim();
  if (!text) return { url: "" };
  if (/\s/.test(text)) return { error: "Remove the spaces from this link" };

  const site = SOCIAL_SITES.find((s) => s.key === key);
  // A handle such as @name (or just name) on a site that has handles.
  if (site?.base && /^@?[A-Za-z0-9._-]{1,40}$/.test(text) && !text.includes(".com")) {
    const handle = text.replace(/^@/, "");
    return { url: site.base + (key === "youtube" ? `@${handle}` : handle) };
  }

  let url;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return { error: "This does not look like a valid link" };
  }
  if (!["http:", "https:"].includes(url.protocol) || !url.hostname.includes(".")) {
    return { error: "This does not look like a valid link" };
  }
  if (HOSTS[key] && !HOSTS[key].includes(url.hostname.toLowerCase())) {
    return { error: `Use a ${site.label} link or handle` };
  }
  url.protocol = "https:";
  return { url: url.toString().replace(/\/$/, "") };
}

// Cleans every link of a form. Returns { links, errors } where links only holds the filled ones.
export function cleanSocialLinks(input) {
  const links = {};
  const errors = {};
  for (const { key } of SOCIAL_SITES) {
    const res = cleanSocialLink(key, input?.[key]);
    if (res.error) errors[key] = res.error;
    else if (res.url) links[key] = res.url;
  }
  return { links, errors };
}

// What the public page may show: only known keys with an https address.
export function readSocialLinks(json) {
  const out = [];
  if (!json || typeof json !== "object") return out;
  for (const { key, label } of SOCIAL_SITES) {
    const url = json[key];
    if (typeof url === "string" && /^https:\/\//.test(url)) out.push({ key, label, url });
  }
  return out;
}
